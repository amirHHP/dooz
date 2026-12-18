import Link from "next/link";
import {
  Scissors,
  Ruler,
  ShoppingBag,
  Sparkles,
  Printer,
  ChevronLeft,
  CheckCircle2,
  Palette,
  FileDown,
  ShieldCheck,
  Users,
  Gift,
  Star,
  Layers,
} from "lucide-react";
import { prisma } from "@/lib/db";
import {
  CATEGORY_LABELS_FA,
  MarketplacePattern,
  ProductCategory,
  SEEDED_PATTERNS,
} from "@/types/marketplace";
import { resolvePatternImage } from "@/lib/pattern-image";
import { formatToman, toPersianDigits } from "@/lib/format";
import { PatternImage } from "@/components/ui/pattern-image";
import { HeroSearchBar } from "@/components/home/hero-search-bar";
import { FeaturedPatternsTabs } from "@/components/home/featured-patterns-tabs";

export const dynamic = "force-dynamic";

const FEATURED_CATEGORIES: {
  id: ProductCategory;
  title: string;
  subtitle: string;
  image: string;
}[] = [
  {
    id: "OUTERWEAR",
    title: CATEGORY_LABELS_FA.OUTERWEAR,
    subtitle: "کت، مانتو و ترنچ‌کت",
    image: "/images/patterns/classic-tailored-blazer-coat.svg",
  },
  {
    id: "DRESSES",
    title: CATEGORY_LABELS_FA.DRESSES,
    subtitle: "مجلسی، پرنسسی و تابستانه",
    image: "/images/patterns/princess-seam-evening-dress.svg",
  },
  {
    id: "TOPS_BLOUSES",
    title: CATEGORY_LABELS_FA.TOPS_BLOUSES,
    subtitle: "شومیز، آستین پفی و یقه شکاری",
    image: "/images/patterns/bishop-sleeve-blouse.svg",
  },
  {
    id: "TROUSERS",
    title: CATEGORY_LABELS_FA.TROUSERS,
    subtitle: "راسته، وایدلگ و پیلی‌دار",
    image: "/images/patterns/high-waisted-wide-leg-pants.svg",
  },
  {
    id: "SKIRTS",
    title: CATEGORY_LABELS_FA.SKIRTS,
    subtitle: "فون، ترک و راسته کلاسیک",
    image: "/images/patterns/a-line-four-panel-skirt.svg",
  },
];

const QUICK_INTENT_CHIPS = [
  { label: "مانتو و کتی", href: "/marketplace?category=OUTERWEAR" },
  { label: "شلوار زنانه", href: "/marketplace?category=TROUSERS" },
  { label: "پیراهن مجلسی", href: "/marketplace?category=DRESSES" },
  { label: "شومیز و بلوز", href: "/marketplace?category=TOPS_BLOUSES" },
  { label: "نسخه کاغذی A0", href: "/marketplace?printEnabled=true" },
  { label: "الگوی رایگان", href: "/marketplace?isFree=true" },
];

async function getFeaturedPatterns(): Promise<MarketplacePattern[]> {
  try {
    const dbPatterns = await prisma.patternProduct.findMany({
      where: { isPublished: true },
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
      orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
      take: 8,
    });

    if (dbPatterns && dbPatterns.length > 0) {
      return (dbPatterns as unknown as MarketplacePattern[]).map((p) => ({
        ...p,
        coverImage: resolvePatternImage(p.coverImage, p.slug),
      }));
    }
  } catch (error) {
    console.warn("HomePage Prisma fetch fallback to SEEDED_PATTERNS:", error);
  }

  return SEEDED_PATTERNS.slice(0, 8).map((p) => ({
    ...p,
    coverImage: resolvePatternImage(p.coverImage, p.slug),
  }));
}

export default async function HomePage() {
  const featuredPatterns = await getFeaturedPatterns();
  const heroPrimary = featuredPatterns[0];
  const heroSecondary = featuredPatterns.slice(1, 3);
  const freePattern =
    featuredPatterns.find((p) => p.price === 0) ||
    SEEDED_PATTERNS.find((p) => p.price === 0);

  return (
    <div className="flex flex-col gap-14 md:gap-20 py-6 md:py-12">
      {/* 1. Buyer-First Product Showcase Hero */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="relative rounded-[2rem] border bg-gradient-to-bl from-primary/10 via-background to-teal-500/10 p-6 sm:p-10 lg:p-12 shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center relative z-10">
            {/* Right/Start: Buyer Value Proposition + Search + Instant Chips */}
            <div className="lg:col-span-7 space-y-6 text-start">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-background/80 backdrop-blur px-3.5 py-1.5 text-xs font-bold text-primary shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
                <span>فروشگاه الگوهای آماده ۱:۱ • فایل دیجیتال و چاپ کاغذی A0</span>
              </div>

              <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-[2.75rem] text-foreground leading-[1.28]">
                الگوی دقیق و آماده‌برش بخرید؛{" "}
                <span className="text-primary">
                  آنی دانلود کنید یا پلات A0 درب منزل بگیرید
                </span>
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                الگوهای تست‌شده با متدهای <strong className="text-foreground">مولر، متریک و گرلاوین</strong> همراه با سایزبندی کامل ۳۶ تا ۴۸، راهنمای متراژ پارچه و تضمین مقیاس ۱:۱ — آماده پرینت خانگی A4، پلاتر A0 یا فایل صنعتی DXF.
              </p>

              {/* Direct Search Bar right inside Hero */}
              <HeroSearchBar />

              {/* Instant Category / Intent Chips */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-muted-foreground ml-1">
                  دسترسی سریع:
                </span>
                {QUICK_INTENT_CHIPS.map((chip) => (
                  <Link
                    key={chip.href}
                    href={chip.href}
                    className="rounded-xl border bg-background/90 hover:bg-primary hover:text-primary-foreground hover:border-primary px-3 py-1.5 text-xs font-bold text-foreground transition-colors"
                  >
                    {chip.label}
                  </Link>
                ))}
              </div>

              {/* Primary Buyer CTAs */}
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/marketplace"
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-primary px-6 py-3.5 text-sm sm:text-base font-extrabold text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all hover:scale-[1.01]"
                >
                  <ShoppingBag className="h-5 w-5" />
                  <span>مرور و خرید الگوها</span>
                  <ChevronLeft className="h-4 w-4" />
                </Link>

                {freePattern && (
                  <Link
                    href={`/marketplace/${freePattern.slug}`}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-600/30 bg-emerald-50/80 dark:bg-emerald-950/30 px-5 py-3.5 text-sm font-extrabold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80 transition-colors"
                  >
                    <Gift className="h-4 w-4 text-emerald-600" />
                    <span>تست رایگان الگوی {freePattern.title.split(" ").slice(0, 3).join(" ")}</span>
                  </Link>
                )}
              </div>

              {/* Buyer Guarantees Strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                  مقیاس واقعی ۱:۱ با کادر ۵×۵ cm
                </span>
                <span className="flex items-center gap-1.5">
                  <FileDown className="h-4 w-4 text-primary shrink-0" />
                  فایل A4 خانگی + A0 پلاتر + DXF
                </span>
                <span className="flex items-center gap-1.5">
                  <Printer className="h-4 w-4 text-teal-600 shrink-0" />
                  چاپ A0 و ارسال پستی به سراسر ایران
                </span>
              </div>
            </div>

            {/* Left/End: Live Product Showcase Mosaic */}
            <div className="lg:col-span-5 space-y-3.5">
              {heroPrimary && (
                <Link
                  href={`/marketplace/${heroPrimary.slug}`}
                  className="group block rounded-3xl border bg-card p-3.5 shadow-xl hover:shadow-2xl hover:border-primary/40 transition-all"
                >
                  <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-muted">
                    <PatternImage
                      src={heroPrimary.coverImage}
                      slug={heroPrimary.slug}
                      alt={heroPrimary.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <span className="rounded-lg bg-primary text-primary-foreground px-2.5 py-1 text-[11px] font-extrabold shadow-sm">
                        پرفروش برگزیده
                      </span>
                      {heroPrimary.isVerified && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-2 py-1 text-[10px] font-bold shadow-sm">
                          <CheckCircle2 className="h-3 w-3" />
                          تایید دوز
                        </span>
                      )}
                    </div>
                    {heroPrimary.printEnabled !== false && (
                      <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg bg-teal-600/95 text-white px-2.5 py-1 text-[10px] font-extrabold shadow-sm">
                        <Printer className="h-3 w-3" />
                        فایل + پرینت کاغذی A0
                      </span>
                    )}
                  </div>

                  <div className="pt-3 px-1 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="font-bold text-primary">
                          {CATEGORY_LABELS_FA[heroPrimary.category as ProductCategory] ||
                            heroPrimary.category}
                        </span>
                        <span>•</span>
                        <span>
                          سایز {toPersianDigits(heroPrimary.supportedSizes?.[0] || "36")} تا{" "}
                          {toPersianDigits(
                            heroPrimary.supportedSizes?.[
                              (heroPrimary.supportedSizes?.length || 1) - 1
                            ] || "46"
                          )}
                        </span>
                      </div>
                      <h2 className="text-sm sm:text-base font-black text-foreground group-hover:text-primary transition-colors truncate">
                        {heroPrimary.title}
                      </h2>
                    </div>

                    <div className="text-left shrink-0">
                      <span className="block text-sm font-black text-primary font-mono">
                        {heroPrimary.price === 0 ? "رایگان" : formatToman(heroPrimary.price)}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-foreground/80 group-hover:text-primary">
                        <span>خرید الگو</span>
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              {/* Two Compact Secondary Pattern Cards */}
              {heroSecondary.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {heroSecondary.map((pat) => (
                    <Link
                      key={pat.id}
                      href={`/marketplace/${pat.slug}`}
                      className="group rounded-2xl border bg-card p-2.5 shadow-sm hover:shadow-md hover:border-primary/40 transition-all flex flex-col justify-between gap-2"
                    >
                      <div className="aspect-[4/3] rounded-xl bg-muted overflow-hidden relative">
                        <PatternImage
                          src={pat.coverImage}
                          slug={pat.slug}
                          alt={pat.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {pat.reviews && pat.reviews.length > 0 && (
                          <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-md bg-background/90 px-1.5 py-0.5 text-[10px] font-mono font-bold text-amber-500">
                            <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                            {toPersianDigits(
                              (
                                pat.reviews.reduce((a, r) => a + r.rating, 0) /
                                pat.reviews.length
                              ).toFixed(1)
                            )}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 px-0.5">
                        <h3 className="text-xs font-extrabold text-foreground group-hover:text-primary line-clamp-1">
                          {pat.title}
                        </h3>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-black text-primary">
                            {pat.price === 0 ? "رایگان" : formatToman(pat.price)}
                          </span>
                          <span className="text-muted-foreground font-semibold">
                            مشاهده ←
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Categories (Immediate Visual Entry) */}
      <section className="container mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              انتخاب سریع بر اساس مدل لباس
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              الگوهای تست‌شده همراه با جدول سایز، طرح فنی جلو و پشت و محاسبه‌گر متراژ پارچه
            </p>
          </div>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
          >
            <span>مشاهده کل بازار</span>
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {FEATURED_CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              href={`/marketplace?category=${cat.id}`}
              className="group rounded-2xl border bg-card p-4 shadow-sm hover:shadow-md hover:border-primary/40 transition-all flex flex-col items-center text-center space-y-3"
            >
              <div className="w-20 h-20 rounded-2xl bg-muted/60 overflow-hidden p-2 flex items-center justify-center">
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm font-extrabold text-foreground group-hover:text-primary transition-colors">
                  {cat.title}
                </h3>
                <p className="text-[11px] text-muted-foreground">{cat.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Interactive Featured Patterns Showcase */}
      <section className="container mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              الگوهای آماده برای خرید و دوخت
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              مستقیماً به سبد خرید اضافه کنید یا مشخصات و متراژ پارچه هر مدل را بررسی نمایید
            </p>
          </div>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-2 rounded-xl border bg-background hover:bg-muted px-4 py-2 text-xs font-bold text-foreground transition-colors self-start sm:self-auto"
          >
            <ShoppingBag className="h-4 w-4 text-primary" />
            <span>همه الگوهای بازار</span>
          </Link>
        </div>

        <FeaturedPatternsTabs patterns={featuredPatterns} />
      </section>

      {/* 4. Buyer Workflow: Digital 1:1 + Postal Print A0 */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border bg-muted/30 p-6 sm:p-10 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-block text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full">
              خرید راحت برای خانگی‌دوزها و مزون‌ها
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              از انتخاب الگو تا برش پارچه در ۳ گام ساده
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="text-base font-extrabold text-foreground">
                ۱. بررسی مدل، سایز و متراژ پارچه
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                پیش از خرید، نمای فنی جلو و پشت، جدول سایزبندی و متراژ دقیق پارچه مورد نیاز برای عرض ۱۵۰ و ۱۱۰ سانتی‌متر را چک کنید.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300">
                <Printer className="h-5 w-5" />
              </div>
              <h3 className="text-base font-extrabold text-foreground">
                ۲. دانلود فوری یا سفارش پلات کاغذی A0
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                فایل دیجیتال سایز دلخواهتان را آنی دانلود کنید یا بدون نیاز به پرینتر، نسخه پرینت‌شده یکپارچه A0 را درب منزل تحویل بگیرید.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                <Ruler className="h-5 w-5" />
              </div>
              <h3 className="text-base font-extrabold text-foreground">
                ۳. برش دقیق با مربع کالیبراسیون ۱:۱
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                تمامی فایل‌های A4 و A0 دارای مربع تست ۵×۵ سانتی‌متر، خط راستا و حق درز هستند تا خروجی نهایی دقیقاً روی تن بنشیند.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Smart Complementary Tools for Dressmakers */}
      <section className="container mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-foreground">
            مدل خاص مد نظرتان را پیدا نکردید؟
          </h2>
          <p className="text-sm text-muted-foreground">
            از ابزارهای هوشمند دوز برای تحلیل عکس ژورنال، الگوسازی سفارشی یا ذخیره اندازه مشتریان استفاده کنید.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link
            href="/ai-analyzer"
            className="group rounded-2xl border bg-card p-6 shadow-sm hover:shadow-md hover:border-amber-400/50 transition-all space-y-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-foreground group-hover:text-amber-600 transition-colors">
              پیدا کردن الگو از روی عکس لباس
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              عکس لباس دلخواهتان را آپلود کنید تا مشابه ترین الگوهای آماده بازار پیشنهاد شود یا سفارش الگوی اختصاصی ثبت کنید.
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 pt-1">
              <span>آپلود عکس مدل</span>
              <ChevronLeft className="h-3.5 w-3.5" />
            </span>
          </Link>

          <Link
            href="/studio"
            className="group rounded-2xl border bg-card p-6 shadow-sm hover:shadow-md hover:border-primary/40 transition-all space-y-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
              <Ruler className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-foreground group-hover:text-primary transition-colors">
              استودیو آنلاین الگوسازی ۱:۱
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              رسم الگوی پایه دامن، بالاتنه، آستین و شلوار بر اساس اندازه‌های شخصی با تطبیق عیوب اندامی و خروجی چاپ A4 و A0.
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-primary pt-1">
              <span>ورود به استودیو آنلاین</span>
              <ChevronLeft className="h-3.5 w-3.5" />
            </span>
          </Link>

          <Link
            href="/clients"
            className="group rounded-2xl border bg-card p-6 shadow-sm hover:shadow-md hover:border-blue-400/50 transition-all space-y-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-foreground group-hover:text-blue-600 transition-colors">
              دفترچه اندازه‌گیری مشتریان (CRM)
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              ذخیره ۲۶ اندازه دقیق و ویژگی‌های اندامی هر مشتری و فراخوانی آنی در استودیو آنلاین برای دوخت شخصی‌دوزی.
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 pt-1">
              <span>مدیریت پرونده مشتریان</span>
              <ChevronLeft className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      </section>

      {/* 6. Buyer Closing CTA + Subtle Designer Landing Link */}
      <section className="container mx-auto px-4 sm:px-6 space-y-4">
        <div className="rounded-3xl bg-gradient-to-l from-primary to-purple-800 p-8 sm:p-12 text-center text-primary-foreground space-y-5 shadow-xl">
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
            همین حالا الگوی بعدی خود را انتخاب و دانلود کنید
          </h2>
          <p className="text-sm sm:text-base text-primary-foreground/90 max-w-2xl mx-auto leading-relaxed">
            از بین الگوهای استاندارد و تست‌شده بازار انتخاب کنید یا با الگوی رایگان کیفیت کالیبراسیون ۱:۱ دوز را امتحان نمایید.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 rounded-xl bg-background px-7 py-3.5 text-sm sm:text-base font-extrabold text-foreground shadow-lg hover:bg-background/90 transition-all"
            >
              <ShoppingBag className="h-5 w-5 text-primary" />
              <span>مرور و خرید الگو</span>
            </Link>
            <Link
              href="/ai-analyzer"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 px-7 py-3.5 text-sm sm:text-base font-extrabold text-white transition-all"
            >
              <Sparkles className="h-5 w-5" />
              <span>جستجو از روی عکس لباس</span>
            </Link>
          </div>
        </div>

        {/* Subtle Designer Entry Bar */}
        <div className="rounded-2xl border bg-muted/30 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Palette className="h-4 w-4 text-teal-600 shrink-0" />
            <span>
              <strong className="text-foreground">طراح الگو یا مدرس خیاطی هستید؟</strong> بدون سرمایه دوخت، فایل و نسخه کاغذی الگوهای خود را بفروشید.
            </span>
          </div>
          <Link
            href="/creators"
            className="inline-flex items-center gap-1.5 font-extrabold text-teal-700 dark:text-teal-300 hover:underline shrink-0"
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>صفحه طراحان و راهنمای فروش الگو</span>
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
