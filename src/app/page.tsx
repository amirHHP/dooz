import Link from "next/link";
import {
  Scissors,
  Ruler,
  ShoppingBag,
  Sparkles,
  Printer,
  ChevronLeft,
  CheckCircle2,
  UploadCloud,
  Wallet,
  PackageCheck,
  Palette,
  FileDown,
  ShieldCheck,
  Layers,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/db";
import {
  CATEGORY_LABELS_FA,
  MarketplacePattern,
  ProductCategory,
  SEEDED_PATTERNS,
} from "@/types/marketplace";
import { resolvePatternImage } from "@/lib/pattern-image";
import { PatternCard } from "@/components/marketplace/pattern-card";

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
      take: 4,
    });

    if (dbPatterns && dbPatterns.length > 0) {
      return dbPatterns as unknown as MarketplacePattern[];
    }
  } catch (error) {
    console.warn("HomePage Prisma fetch fallback to SEEDED_PATTERNS:", error);
  }

  return SEEDED_PATTERNS.slice(0, 4).map((p) => ({
    ...p,
    coverImage: resolvePatternImage(p.coverImage, p.slug),
  }));
}

export default async function HomePage() {
  const featuredPatterns = await getFeaturedPatterns();

  return (
    <div className="flex flex-col gap-16 md:gap-20 py-8 md:py-14">
      {/* 1. Hero Section */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6 text-start">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3.5 py-1.5 text-xs font-bold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              <span>بازار تخصصی الگوی آماده و استودیو پارامتریک ایران</span>
            </div>

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl text-foreground leading-[1.3]">
              طرح و الگو بلدی اما سرمایه دوخت نداری؟{" "}
              <span className="text-primary">
                طرحت را فایل کن یا به صورت پرینت‌شده بفروش!
              </span>
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl">
              در دوز، طراحان و فارغ‌التحصیلان خیاطی الگوهای خود را یک‌بار ثبت می‌کنند و بدون هزینه پارچه، کارگاه یا ارسال، هم‌زمان از فروش{" "}
              <strong className="text-foreground">فایل دیجیتال (۸۰٪ سهم طراح)</strong>{" "}
              و{" "}
              <strong className="text-foreground">نسخه پرینت‌شده کاغذی A0</strong>{" "}
              درآمد واقعی کسب می‌کنند. خریداران نیز فایل دقیق ۱:۱ یا نسخه چاپی آماده برش را درب منزل تحویل می‌گیرند.
            </p>

            {/* Primary CTAs */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3.5 pt-2">
              <Link
                href="/marketplace"
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-primary px-6 py-4 text-sm sm:text-base font-extrabold text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all hover:scale-[1.01]"
              >
                <ShoppingBag className="h-5 w-5" />
                <span>مرور و خرید الگو (فایل و چاپی)</span>
                <ChevronLeft className="h-4 w-4" />
              </Link>

              <Link
                href="/creator/new"
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 border-teal-600/30 bg-teal-50/70 dark:bg-teal-950/30 px-6 py-4 text-sm sm:text-base font-extrabold text-teal-800 dark:text-teal-200 hover:bg-teal-100/80 dark:hover:bg-teal-950/60 transition-colors"
              >
                <Palette className="h-5 w-5 text-teal-600" />
                <span>طراح هستم — شروع فروش الگو</span>
              </Link>
            </div>

            {/* Trust Micro Badges */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                دانلود آنی A4 خانگی و A0 پلاتر + DXF
              </span>
              <span className="flex items-center gap-1.5">
                <Printer className="h-4 w-4 text-primary shrink-0" />
                پرینت پلاتر A0 و ارسال پستی به سراسر ایران
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
                تسویه مستقیم شبا بدون سرمایه اولیه
              </span>
            </div>
          </div>

          {/* Right Visual Showcase Card: Dual Digital + Print-on-Demand Economics */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl border bg-card p-6 shadow-xl space-y-5 overflow-hidden">
              <div className="flex items-center justify-between border-b pb-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Layers className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-black text-foreground">
                      فروش دوگانه دوز (دیجیتال + کاغذی)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      یک فایل آپلود کن، در دو کانال بفروش
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 text-[11px] font-bold border border-emerald-200 dark:border-emerald-800">
                  سرمایه دوخت: ۰ تومان
                </span>
              </div>

              {/* Channel 1: Digital */}
              <div className="rounded-2xl border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-foreground">
                    <FileDown className="h-4 w-4 text-primary" />
                    کانال ۱: فایل دیجیتال آنی
                  </span>
                  <span className="text-xs font-black text-primary bg-primary/10 px-2.5 py-0.5 rounded-lg">
                    ۸۰٪ سهم طراح
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  فایل‌های A4، پلاتر A0، برداری SVG یا DXF صنعتی به صورت نامحدود دانلود می‌شوند و ۸۰٪ مبلغ آنی به کیف پول شما واریز می‌گردد.
                </p>
              </div>

              {/* Channel 2: Print-on-Demand */}
              <div className="rounded-2xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/20 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-teal-900 dark:text-teal-200">
                    <Printer className="h-4 w-4 text-teal-600" />
                    کانال ۲: نسخه پرینت‌شده کاغذی A0
                  </span>
                  <span className="text-xs font-black text-teal-700 dark:text-teal-300 bg-teal-100 dark:bg-teal-900/60 px-2.5 py-0.5 rounded-lg">
                    +۱۵٪ حق‌التالیف چاپ
                  </span>
                </div>
                <p className="text-xs text-teal-800/80 dark:text-teal-300/80 leading-relaxed">
                  وقتی خریدار نسخه کاغذی سفارش دهد، دوز الگو را در ابعاد واقعی ۱:۱ پلات گرفته و با پست پیشتاز می‌فرستد؛ بدون اینکه یک ریال هزینه چاپ بپردازید!
                </p>
              </div>

              {/* Calibration Preview Strip */}
              <div className="rounded-xl border border-dashed border-primary/40 bg-background p-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Ruler className="h-4 w-4 text-primary" />
                  <span className="font-bold text-foreground">تضمین مقیاس ۱:۱ واقعی</span>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  مربع کالیبراسیون ۵×۵ cm
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 3-Step Visual Section: How Digital + Print-on-Demand Works */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border bg-muted/30 p-6 sm:p-10 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="inline-block text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full">
              ویژه طراحان مد و فارغ‌التحصیلان خیاطی
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              چطور بدون سرمایه دوخت و کارگاه، از مهارت الگوسازی درآمد بسازیم؟
            </h2>
            <p className="text-sm text-muted-foreground">
              فقط در سه گام ساده، الگوهای کاغذی یا دیجیتال خود را به جریان درآمد پایدار تبدیل کنید.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Step 1 */}
            <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-3 relative">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <span className="text-2xl font-black text-muted-foreground/30 font-mono">
                  ۰۱
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-foreground">
                ۱. آپلود یک‌باره الگو (فایل یا پارامتریک)
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                فایل PDF آماده (سایز A4 یا پلاتر A0) را آپلود کنید یا با استودیو آنلاین دوز یک الگوی پارامتریک با سایزبندی ۳۶ تا ۵۲ بسازید. بدون نیاز به دانش فنی یا کدنویسی.
              </p>
            </div>

            {/* Step 2 */}
            <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-3 relative">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <Wallet className="h-6 w-6" />
                </div>
                <span className="text-2xl font-black text-muted-foreground/30 font-mono">
                  ۰۲
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-foreground">
                ۲. فروش فایل دیجیتال با ۸۰٪ سهم طراح
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                خیاطان و مزون‌داران فایل الگوی شما را بلافاصله دانلود می‌کنند و ۸۰٪ مبلغ فروش مستقیماً به کیف پول شما اضافه می‌شود؛ قابل برداشت با شماره شبا.
              </p>
            </div>

            {/* Step 3 */}
            <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-3 relative">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300">
                  <PackageCheck className="h-6 w-6" />
                </div>
                <span className="text-2xl font-black text-muted-foreground/30 font-mono">
                  ۰۳
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-foreground">
                ۳. چاپ پلاتر A0 و ارسال پستی توسط دوز
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                خریدارانی که پرینتر ندارند نسخه کاغذی A0 را سفارش می‌دهند. دوز چاپ، بسته‌بندی و ارسال پستی را انجام می‌دهد و شما ۱۵٪ حق‌التالیف چاپ را علاوه بر سهم الگو دریافت می‌کنید.
              </p>
            </div>
          </div>

          <div className="text-center pt-2">
            <Link
              href="/creator/new"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 px-6 py-3 text-sm font-extrabold text-white shadow-md transition-colors"
            >
              <Palette className="h-4 w-4" />
              <span>همین حالا اولین الگوی خود را ثبت کنید</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Featured Categories */}
      <section className="container mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              دسته‌بندی‌های محبوب بازار الگو
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              الگوهای تست‌شده با راهنمای متراژ پارچه و سایزبندی استاندارد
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

      {/* 4. Live Featured Patterns */}
      <section className="container mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              الگوهای برگزیده طراحان دوز
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              آماده دانلود آنی (PDF و DXF) و ارسال پستی نسخه پرینت‌شده کاغذی A0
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredPatterns.map((pattern) => (
            <PatternCard key={pattern.id} pattern={pattern} />
          ))}
        </div>
      </section>

      {/* 5. Secondary Tools: Studio CAD, AI Photo-to-Pattern & Client CRM */}
      <section className="container mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-foreground">
            ابزارهای هوشمند مکمل برای خیاطان و مزون‌داران
          </h2>
          <p className="text-sm text-muted-foreground">
            در کنار خرید و فروش الگو، از استودیو الگوسازی آنلاین و دستیار هوش مصنوعی دوز استفاده کنید.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
              رسم الگوی پایه دامن، بالاتنه، آستین و شلوار به متدهای مولر، متریک و گرلاوین با تطبیق عیوب اندامی و خروجی چاپ A4 و A0.
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-primary pt-1">
              <span>ورود به استودیو آنلاین</span>
              <ChevronLeft className="h-3.5 w-3.5" />
            </span>
          </Link>

          <Link
            href="/ai-analyzer"
            className="group rounded-2xl border bg-card p-6 shadow-sm hover:shadow-md hover:border-amber-400/50 transition-all space-y-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-foreground group-hover:text-amber-600 transition-colors">
              تبدیل عکس لباس به الگو (هوش مصنوعی)
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              عکس ژورنالی یا مدل دلخواهتان را آپلود کنید تا نوع یقه، آستین، برش‌ها و متراژ پارچه استخراج شود یا سفارش الگوی اختصاصی ثبت کنید.
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 pt-1">
              <span>تحلیل عکس مدل</span>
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

      {/* 6. Final Dual CTA Banner */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-gradient-to-l from-primary to-purple-800 p-8 sm:p-12 text-center text-primary-foreground space-y-6 shadow-xl">
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
            الگوی بعدی خود را همین امروز پیدا کنید یا بفروشید
          </h2>
          <p className="text-sm sm:text-base text-primary-foreground/90 max-w-2xl mx-auto leading-relaxed">
            چه به دنبال الگوی دقیق و آماده‌چاپ برای دوخت هستید و چه طراح لباسی که می‌خواهد بدون سرمایه تولید به درآمد برسد، دوز کنار شماست.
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
              href="/creator/new"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 px-7 py-3.5 text-sm sm:text-base font-extrabold text-white transition-all"
            >
              <Scissors className="h-5 w-5" />
              <span>شروع فروش الگو (رایگان)</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
