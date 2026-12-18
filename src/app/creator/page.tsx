import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Sparkles,
  FilePlus2,
  Wallet,
  Printer,
  ShoppingBag,
  Layers,
  CheckCircle2,
  ArrowUpLeft,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { formatToman, toPersianDigits } from "@/lib/format";
import {
  CreatorDashboardClient,
  CreatorPatternItem,
  OpenCustomRequestItem,
} from "@/components/creator/creator-dashboard-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "پنل فروشندگان | دوز (Dooz)",
  description:
    "مدیریت فروش فایل دیجیتال و نسخه پرینت‌شده کاغذی الگوها، پیگیری سفارش‌ها و تسویه حساب شبا",
};

export default async function CreatorDashboardPage() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    redirect("/login?callbackUrl=/creator");
  }

  const [creator, printOrdersGroup, digitalSalesAgg, printSalesAgg, openRequestsRaw] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: {
          createdPatterns: {
            orderBy: { createdAt: "desc" },
          },
        },
      }),
      prisma.printOrder.groupBy({
        by: ["patternId"],
        where: {
          pattern: { creatorId: userId },
          status: { not: "CANCELLED" },
        },
        _count: { _all: true },
      }),
      prisma.purchase.aggregate({
        where: {
          pattern: { creatorId: userId },
          status: "COMPLETED",
        },
        _count: { _all: true },
        _sum: { pricePaid: true },
      }),
      prisma.printOrder.aggregate({
        where: {
          pattern: { creatorId: userId },
          status: { not: "CANCELLED" },
        },
        _count: { _all: true },
        _sum: { printCost: true },
      }),
      prisma.customPatternRequest.findMany({
        where: { status: "OPEN" },
        include: {
          requester: {
            select: { id: true, name: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
    ]);

  const printCountByPatternId = new Map<string, number>();
  for (const row of printOrdersGroup) {
    printCountByPatternId.set(row.patternId, row._count._all);
  }

  const patterns: CreatorPatternItem[] = (creator?.createdPatterns || []).map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    category: p.category,
    baseBlock: p.baseBlock,
    draftingMethod: p.draftingMethod,
    fitType: p.fitType,
    difficulty: p.difficulty,
    price: p.price,
    coverImage: p.coverImage,
    printEnabled: p.printEnabled,
    printAddonPrice: p.printAddonPrice,
    supportedSizes: p.supportedSizes || [],
    hasSeamAllowance: p.hasSeamAllowance,
    isVerified: p.isVerified,
    isPublished: p.isPublished,
    salesCount: p.salesCount || 0,
    printOrdersCount: printCountByPatternId.get(p.id) || 0,
    createdAt: p.createdAt.toISOString(),
  }));

  const openRequests: OpenCustomRequestItem[] = openRequestsRaw.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    referenceImageUrl: r.referenceImageUrl,
    budgetToman: r.budgetToman,
    preferredFormat: r.preferredFormat,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    requester: r.requester,
  }));

  const publishedCount = patterns.filter((p) => p.isPublished).length;
  const draftCount = patterns.length - publishedCount;
  const digitalSalesCount =
    digitalSalesAgg._count._all || patterns.reduce((sum, p) => sum + p.salesCount, 0);
  const digitalGrossToman =
    digitalSalesAgg._sum.pricePaid ??
    patterns.reduce((sum, p) => sum + p.price * p.salesCount, 0);

  const printOrdersCount = printSalesAgg._count._all || 0;
  const printGrossToman = printSalesAgg._sum.printCost || 0;
  const printRoyaltyToman = Math.floor(printGrossToman * 0.15);

  const walletBalance = creator?.walletBalance || 0;
  const isCreatorRole = creator?.role === "CREATOR" || creator?.role === "ADMIN";

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 py-8 px-4 sm:px-6 lg:px-8" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Welcoming Graduate Onboarding Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-teal-700 via-teal-600 to-emerald-600 text-white p-6 sm:p-8 shadow-lg shadow-teal-600/15">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>فرصت کسب درآمد برای طراحان و فارغ‌التحصیلان طراحی لباس و خیاطی</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-black leading-relaxed">
                طرح و الگو بلدی اما سرمایه دوخت نداری؟ طرحت را آپلود کن، دوز فایل و نسخه پرینت‌شده را برایت می‌فروشد.
              </h2>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-teal-50/95">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>۸۰٪ سهم فروش فایل دیجیتال برای شما</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>۱۵٪ حق‌التالیف چاپ پلاتر بدون هزینه چاپ و ارسال</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>تسویه شفاف و مستقیم به شماره شبا</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/creator/new"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-white text-teal-800 hover:bg-teal-50 font-black text-sm shadow-md transition-all"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>آپلود و انتشار اولین الگو</span>
              </Link>
              <Link
                href="/creator/earnings"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-teal-900/40 hover:bg-teal-900/60 border border-white/25 text-white font-bold text-sm transition-colors"
              >
                <Wallet className="w-4 h-4" />
                <span>کیف پول و تسویه</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Creator Profile Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-white text-xl font-black shadow-md shadow-teal-500/20 shrink-0">
              {creator?.name?.slice(0, 1) || "ط"}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-slate-900 dark:text-white">
                  {creator?.name || "پنل فروشنده دوز"}
                </h1>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${
                    isCreatorRole
                      ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800"
                      : "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                  }`}
                >
                  {isCreatorRole ? "طراح فعال دوز" : "آماده انتشار اولین الگو"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {creator?.bio || "مدیریت الگوهای خیاطی، سفارش‌های پرینت کاغذی و درآمد فروش"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/studio"
              className="px-4 py-2.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 hover:bg-teal-100 font-bold text-xs sm:text-sm transition-colors"
            >
              ساخت در استودیو
            </Link>
            <Link
              href="/creator/earnings"
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs sm:text-sm transition-colors"
            >
              داشبورد درآمد و شبا
            </Link>
            <Link
              href="/creator/new"
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs sm:text-sm shadow-sm transition-all flex items-center gap-1.5"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>انتشار الگوی جدید</span>
            </Link>
          </div>
        </div>

        {/* 4 Clear KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Active / Draft Patterns */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>الگوهای فعال / پیش‌نویس</span>
              <Layers className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
              {toPersianDigits(publishedCount)}{" "}
              <span className="text-sm font-bold text-slate-400">
                / {toPersianDigits(draftCount)} پیش‌نویس
              </span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              مجموع الگوهای ثبت‌شده: {toPersianDigits(patterns.length)} الگو
            </div>
          </div>

          {/* KPI 2: Digital Pattern Sales */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>فروش فایل دیجیتال</span>
              <ShoppingBag className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
              {toPersianDigits(digitalSalesCount)}{" "}
              <span className="text-xs font-medium text-slate-400">فروش</span>
            </div>
            <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
              فروش ناخالص: {formatToman(digitalGrossToman)}
            </div>
          </div>

          {/* KPI 3: Printed Orders */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>سفارش‌های پرینت‌شده</span>
              <Printer className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
              {toPersianDigits(printOrdersCount)}{" "}
              <span className="text-xs font-medium text-slate-400">سفارش پلاتر</span>
            </div>
            <div className="text-xs text-indigo-600 dark:text-indigo-400 mt-2 font-medium">
              حق‌التالیف چاپ (۱۵٪): {formatToman(printRoyaltyToman)}
            </div>
          </div>

          {/* KPI 4: Available Wallet Balance */}
          <div className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <span>موجودی قابل برداشت</span>
              <Wallet className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-2">
              {formatToman(walletBalance)}
            </div>
            <Link
              href="/creator/earnings"
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline mt-2"
            >
              <span>درخواست تسویه به شبا</span>
              <ArrowUpLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Client Interactive Patterns List & Open Custom Requests */}
        <CreatorDashboardClient
          initialPatterns={patterns}
          initialOpenRequests={openRequests}
          canRefreshRequestsFromApi={isCreatorRole}
        />
      </div>
    </div>
  );
}
