import Link from "next/link";
import type { Metadata } from "next";
import {
  Palette,
  Sparkles,
  FileDown,
  Printer,
  Ruler,
  UploadCloud,
  Wallet,
  PackageCheck,
  CheckCircle2,
  ShieldCheck,
  Layers,
  ChevronLeft,
  Wand2,
} from "lucide-react";

export const metadata: Metadata = {
  title: "فروش الگو برای طراحان | دوز (Dooz)",
  description:
    "طرح و الگو بلدی اما سرمایه دوخت نداری؟ الگوهای خود را در دوز ثبت کنید و از فروش فایل دیجیتال (۸۰٪ سهم طراح) و نسخه پرینت‌شده کاغذی A0 (۱۵٪ حق‌التالیف) درآمد بسازید.",
};

export default function CreatorsLandingPage() {
  return (
    <div className="flex flex-col gap-16 md:gap-20 py-8 md:py-14">
      {/* 1. Designer Hero Section */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6 text-start">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-50 dark:bg-teal-950/40 px-3.5 py-1.5 text-xs font-bold text-teal-800 dark:text-teal-200">
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              <span>پنل درآمدزایی طراحان مد، الگوسازان و فارغ‌التحصیلان خیاطی</span>
            </div>

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl text-foreground leading-[1.3]">
              طرح و الگو بلدی اما سرمایه دوخت نداری؟{" "}
              <span className="text-teal-600 dark:text-teal-400">
                طرحت را فایل کن یا به صورت پرینت‌شده بفروش!
              </span>
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl">
              در دوز، طراحان و فارغ‌التحصیلان خیاطی الگوهای خود را یک‌بار ثبت می‌کنند و بدون هزینه پارچه، کارگاه یا ارسال، هم‌زمان از فروش{" "}
              <strong className="text-foreground">فایل دیجیتال (۸۰٪ سهم طراح)</strong>{" "}
              و{" "}
              <strong className="text-foreground">نسخه پرینت‌شده کاغذی A0</strong>{" "}
              درآمد واقعی کسب می‌کنند.
            </p>

            {/* Primary Creator CTAs */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3.5 pt-2">
              <Link
                href="/login?role=CREATOR&callbackUrl=/creator/new"
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 px-6 py-4 text-sm sm:text-base font-extrabold text-white shadow-lg shadow-teal-600/25 transition-all hover:scale-[1.01]"
              >
                <Palette className="h-5 w-5" />
                <span>شروع فروش و ثبت اولین الگو</span>
                <ChevronLeft className="h-4 w-4" />
              </Link>

              <Link
                href="/login?role=CREATOR&callbackUrl=/creator"
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 border-border bg-background hover:bg-muted px-6 py-4 text-sm sm:text-base font-extrabold text-foreground transition-colors"
              >
                <Wallet className="h-5 w-5 text-teal-600" />
                <span>ورود به پنل طراحان</span>
              </Link>
            </div>

            {/* Trust Micro Badges */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                ۸۰٪ سهم خالص طراح از هر فروش دیجیتال
              </span>
              <span className="flex items-center gap-1.5">
                <Printer className="h-4 w-4 text-teal-600 shrink-0" />
                چاپ پلاتر A0 و ارسال پستی با دوز (بدون هزینه برای طراح)
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                تسویه مستقیم شبا بدون سرمایه اولیه
              </span>
            </div>
          </div>

          {/* Left Visual Showcase Card: Dual Digital + Print-on-Demand Economics */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl border bg-card p-6 shadow-xl space-y-5 overflow-hidden">
              <div className="flex items-center justify-between border-b pb-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600">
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

      {/* 2. 3-Step Visual Section */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border bg-muted/30 p-6 sm:p-10 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="inline-block text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-500/10 px-3 py-1 rounded-full">
              فرآیند شفاف کسب درآمد در دوز
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground">
              چطور بدون سرمایه دوخت و کارگاه، از مهارت الگوسازی درآمد بسازیم؟
            </h2>
            <p className="text-sm text-muted-foreground">
              فقط در سه گام ساده، الگوهای کاغذی یا دیجیتال خود را به جریان درآمد پایدار تبدیل کنید.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                فایل PDF آماده (سایز A4 یا پلاتر A0) را آپلود کنید یا با استودیو آنلاین دوز یک الگوی پارامتریک با سایزبندی ۳۶ تا ۵۲ بسازید. بدون نیاز به کدنویسی.
              </p>
            </div>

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

      {/* 3. Custom Requests & Studio Creation Advantages */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl border bg-card p-6 sm:p-8 space-y-4 shadow-sm">
            <div className="h-12 w-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Wand2 className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-black text-foreground">
              دریافت سفارش‌های الگوسازی اختصاصی کاربران
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              مشتریانی که عکس لباس ژورنالی خود را در بخش هوش مصنوعی دوز آپلود می‌کنند، می‌توانند سفارش الگوسازی اختصاصی با بودجه مشخص ثبت کنند و شما در پنل طراحان به این درخواست‌ها دسترسی دارید.
            </p>
            <Link
              href="/login?role=CREATOR&callbackUrl=/creator"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 dark:text-amber-300 hover:underline"
            >
              <span>مشاهده درخواست‌های باز در پنل طراحان</span>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-3xl border bg-card p-6 sm:p-8 space-y-4 shadow-sm">
            <div className="h-12 w-12 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center">
              <Ruler className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-black text-foreground">
              نداشتن نرم‌افزار کدنویسی یا جمینی؟ از استودیو دوز استفاده کنید
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              اگر فایل آماده ندارید، در استودیو پارامتریک دوز پایه الگو را با متدهای مولر، متریک یا گرلاوین بسازید و با یک کلیک آن را به محصول قابل فروش در بازار تبدیل کنید.
            </p>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary hover:underline"
            >
              <span>ساخت الگو در استودیو آنلاین</span>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Final Creator CTA */}
      <section className="container mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-gradient-to-l from-teal-700 to-emerald-700 p-8 sm:p-12 text-center text-white space-y-5 shadow-xl">
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
            اولین الگوی خود را امروز منتشر کنید
          </h2>
          <p className="text-sm sm:text-base text-teal-50/90 max-w-2xl mx-auto leading-relaxed">
            ثبت‌نام طراحان رایگان است؛ فقط فایل یا پریست الگوی خود را ثبت کنید تا خریداران سراسر ایران به آن دسترسی پیدا کنند.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/login?role=CREATOR&callbackUrl=/creator/new"
              className="inline-flex items-center gap-2 rounded-xl bg-white text-teal-900 px-7 py-3.5 text-sm sm:text-base font-extrabold shadow-lg hover:bg-teal-50 transition-all"
            >
              <Palette className="h-5 w-5 text-teal-600" />
              <span>ثبت‌نام طراح و انتشار الگو</span>
            </Link>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 px-7 py-3.5 text-sm sm:text-base font-extrabold text-white transition-all"
            >
              <span>مشاهده بازار الگوها</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
