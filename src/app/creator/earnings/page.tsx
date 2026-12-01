"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  Coins,
  FileSpreadsheet,
  Loader2,
  Printer,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { EarningsChart, MonthlyEarningsPoint } from "@/components/creator/earnings-chart";
import { formatToman, formatJalaliDate, toLatinDigits, toPersianDigits } from "@/lib/format";
import { validateSheba, ShebaValidationResult } from "@/lib/ledger";
import { PRINT_ORDER_STATUS_LABELS_FA, PrintOrderStatus } from "@/types/marketplace";

type RangeOption = "30d" | "6m" | "all";

interface TransactionRow {
  id: string;
  amount: number;
  type: "CREDIT" | "DEBIT" | "COMMISSION" | "PAYOUT" | string;
  balanceAfter: number;
  referenceId?: string | null;
  description: string;
  createdAt: string;
}

interface PayoutRow {
  id: string;
  amount: number;
  shebaNumber: string;
  accountHolderName: string;
  bankName?: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "PAID";
  adminNotes?: string | null;
  processedAt?: string | null;
  createdAt: string;
}

interface RecentPurchaseRow {
  id: string;
  pricePaid: number;
  deliveryFormat: string;
  createdAt: string;
  pattern?: { id: string; title: string; slug: string; price: number };
}

interface RecentPrintOrderRow {
  id: string;
  selectedSizes: string[];
  paperFormat: string;
  printCost: number;
  status: PrintOrderStatus;
  createdAt: string;
  pattern?: { id: string; title: string; slug: string; printAddonPrice: number };
}

interface EarningsPayload {
  walletBalanceToman: number;
  shebaNumber: string | null;
  grossSalesToman: number;
  digitalGrossToman: number;
  printGrossToman: number;
  printRoyaltyToman: number;
  netEarningsToman: number;
  salesCount: number;
  printOrderCount: number;
  pendingPayoutsToman: number;
  paidPayoutsToman: number;
  chartData: MonthlyEarningsPoint[];
  transactions: TransactionRow[];
  payouts: PayoutRow[];
  recentPurchases: RecentPurchaseRow[];
  recentPrintOrders: RecentPrintOrderRow[];
}

const EMPTY_EARNINGS: EarningsPayload = {
  walletBalanceToman: 0,
  shebaNumber: null,
  grossSalesToman: 0,
  digitalGrossToman: 0,
  printGrossToman: 0,
  printRoyaltyToman: 0,
  netEarningsToman: 0,
  salesCount: 0,
  printOrderCount: 0,
  pendingPayoutsToman: 0,
  paidPayoutsToman: 0,
  chartData: [],
  transactions: [],
  payouts: [],
  recentPurchases: [],
  recentPrintOrders: [],
};

const PAYOUT_STATUS_META: Record<
  PayoutRow["status"],
  { label: string; badgeClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  PENDING: {
    label: "در انتظار بررسی",
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    Icon: Clock,
  },
  APPROVED: {
    label: "تایید شده (در صف پایا)",
    badgeClass:
      "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    Icon: CheckCircle2,
  },
  PAID: {
    label: "واریز شده",
    badgeClass:
      "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    Icon: CheckCircle2,
  },
  REJECTED: {
    label: "رد شده",
    badgeClass:
      "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
    Icon: XCircle,
  },
};

export default function CreatorEarningsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [timeFilter, setTimeFilter] = useState<RangeOption>("6m");
  const [earnings, setEarnings] = useState<EarningsPayload>(EMPTY_EARNINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeLedgerTab, setActiveLedgerTab] = useState<
    "TRANSACTIONS" | "PAYOUTS" | "ORDERS"
  >("TRANSACTIONS");

  // Payout Modal State
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState<string>("");
  const [shebaInput, setShebaInput] = useState<string>("");
  const [accountHolder, setAccountHolder] = useState<string>("");
  const [shebaValidation, setShebaValidation] = useState<ShebaValidationResult>({
    valid: false,
  });
  const [payoutError, setPayoutError] = useState<string | null>(null);
  const [payoutSuccess, setPayoutSuccess] = useState<string | null>(null);
  const [isSubmittingPayout, setIsSubmittingPayout] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?callbackUrl=/creator/earnings");
    }
  }, [status, router]);

  useEffect(() => {
    if (session?.user?.name && !accountHolder) {
      setAccountHolder(session.user.name);
    }
  }, [session?.user?.name, accountHolder]);

  const fetchEarnings = useCallback(async (range: RangeOption) => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(`/api/creator/earnings?range=${range}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.success) {
        throw new Error(json.error || "خطا در دریافت گزارش مالی طراح.");
      }

      setEarnings({
        walletBalanceToman: json.walletBalanceToman ?? 0,
        shebaNumber: json.shebaNumber ?? null,
        grossSalesToman: json.grossSalesToman ?? 0,
        digitalGrossToman: json.digitalGrossToman ?? 0,
        printGrossToman: json.printGrossToman ?? 0,
        printRoyaltyToman: json.printRoyaltyToman ?? 0,
        netEarningsToman: json.netEarningsToman ?? 0,
        salesCount: json.salesCount ?? 0,
        printOrderCount: json.printOrderCount ?? 0,
        pendingPayoutsToman: json.pendingPayoutsToman ?? 0,
        paidPayoutsToman: json.paidPayoutsToman ?? 0,
        chartData: Array.isArray(json.chartData) ? json.chartData : [],
        transactions: Array.isArray(json.transactions) ? json.transactions : [],
        payouts: Array.isArray(json.payouts) ? json.payouts : [],
        recentPurchases: Array.isArray(json.recentPurchases) ? json.recentPurchases : [],
        recentPrintOrders: Array.isArray(json.recentPrintOrders) ? json.recentPrintOrders : [],
      });

      if (json.shebaNumber) {
        setShebaInput((prev) => prev || json.shebaNumber);
      }
    } catch (err: any) {
      setFetchError(err?.message || "دریافت اطلاعات مالی با خطا مواجه شد.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      void fetchEarnings(timeFilter);
    }
  }, [status, timeFilter, fetchEarnings]);

  useEffect(() => {
    if (!shebaInput.trim()) {
      setShebaValidation({ valid: false });
      return;
    }
    const clean = toLatinDigits(shebaInput);
    setShebaValidation(validateSheba(clean));
  }, [shebaInput]);

  const handleOpenPayout = () => {
    setPayoutError(null);
    setPayoutSuccess(null);
    if (earnings.walletBalanceToman >= 100000) {
      setPayoutAmount(String(earnings.walletBalanceToman));
    } else {
      setPayoutAmount("");
    }
    if (earnings.shebaNumber && !shebaInput) {
      setShebaInput(earnings.shebaNumber);
    }
    if (session?.user?.name && !accountHolder) {
      setAccountHolder(session.user.name);
    }
    setIsPayoutModalOpen(true);
  };

  const handleClosePayout = () => {
    setIsPayoutModalOpen(false);
  };

  const handleSubmitPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutError(null);
    setPayoutSuccess(null);

    const amountNum = Math.round(Number(toLatinDigits(payoutAmount)) || 0);

    if (amountNum < 100000) {
      setPayoutError("حداقل مبلغ تسویه ۱۰۰,۰۰۰ تومان می‌باشد.");
      return;
    }

    if (amountNum > earnings.walletBalanceToman) {
      setPayoutError("مبلغ درخواستی بیشتر از موجودی قابل تسویه است.");
      return;
    }

    if (!shebaValidation.valid) {
      setPayoutError(shebaValidation.error || "شماره شبا نامعتبر است.");
      return;
    }

    if (!accountHolder.trim()) {
      setPayoutError("نام و نام خانوادگی صاحب حساب الزامی است.");
      return;
    }

    setIsSubmittingPayout(true);
    try {
      const res = await fetch("/api/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountNum,
          shebaNumber: shebaValidation.sheba || toLatinDigits(shebaInput).trim().toUpperCase(),
          accountHolderName: accountHolder.trim(),
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPayoutError(json.error || "خطا در ثبت درخواست تسویه");
        return;
      }

      setPayoutSuccess(
        `درخواست تسویه به مبلغ ${formatToman(amountNum)} با موفقیت ثبت گردید.`
      );
      await fetchEarnings(timeFilter);

      setTimeout(() => {
        setIsPayoutModalOpen(false);
        setPayoutSuccess(null);
      }, 1500);
    } catch (err: any) {
      setPayoutError("خطای اتصال به سرور: " + (err?.message || "نامشخص"));
    } finally {
      setIsSubmittingPayout(false);
    }
  };

  const parsedPayoutAmount = Math.round(Number(toLatinDigits(payoutAmount)) || 0);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50/50 dark:bg-slate-950" dir="rtl">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
          <span>در حال بارگذاری داشبورد مالی...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 py-8 px-4 sm:px-6 lg:px-8" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link href="/creator" className="hover:text-teal-600 hover:underline">
            استودیو طراحان
          </Link>
          <span>/</span>
          <span className="font-bold text-slate-900 dark:text-white">داشبورد درآمد و تسویه حساب</span>
        </div>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              داشبورد مالی و تسویه شبا
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              گزارش لحظه‌ای فروش فایل دیجیتال (۸۰٪ سهم طراح)، حق‌التالیف چاپ پلاتر (۱۵٪) و سوابق واریز شبا
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchEarnings(timeFilter)}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>بروزرسانی</span>
            </button>

            <button
              type="button"
              onClick={handleOpenPayout}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-l from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-500/20 transition-all inline-flex items-center justify-center gap-2"
            >
              <Banknote className="w-4 h-4" />
              <span>درخواست تسویه به شبا</span>
            </button>
          </div>
        </div>

        {/* Fetch Error Alert */}
        {fetchError && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{fetchError}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchEarnings(timeFilter)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {/* 4 Real KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Gross Sales */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>مجموع فروش ناخالص</span>
              <TrendingUp className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
              {isLoading ? "..." : formatToman(earnings.grossSalesToman)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              دیجیتال: {formatToman(earnings.digitalGrossToman)} • چاپ: {formatToman(earnings.printGrossToman)}
            </div>
          </div>

          {/* Net Earnings (80% + Print Royalties) */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>درآمد خالص طراح</span>
              <Coins className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-teal-700 dark:text-teal-400 mt-2">
              {isLoading ? "..." : formatToman(earnings.netEarningsToman)}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
              ۸۰٪ دیجیتال + {formatToman(earnings.printRoyaltyToman)} حق‌التالیف چاپ
            </div>
          </div>

          {/* Available Wallet Balance */}
          <div className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <span>موجودی قابل برداشت کیف پول</span>
              <Wallet className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-2">
              {isLoading ? "..." : formatToman(earnings.walletBalanceToman)}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-2">
              در صف واریز: {formatToman(earnings.pendingPayoutsToman)} • تسویه‌شده:{" "}
              {formatToman(earnings.paidPayoutsToman)}
            </div>
          </div>

          {/* Digital & Print Order Counts */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>آمار سفارش‌های موفق</span>
              <ShoppingBag className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
              {isLoading
                ? "..."
                : `${toPersianDigits(earnings.salesCount)} دیجیتال / ${toPersianDigits(
                    earnings.printOrderCount
                  )} پرینت`}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              شامل دانلودهای موفق و سفارش‌های پلاتر
            </div>
          </div>
        </div>

        {/* Chart Section */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                روند ماهانه فروش و سهم خالص
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                تفکیک فروش ناخالص و درآمد خالص واریز شده به کیف پول در بازه انتخابی
              </p>
            </div>

            <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold self-start sm:self-auto">
              {[
                { id: "30d" as const, label: "۳۰ روز گذشته" },
                { id: "6m" as const, label: "۶ ماه اخیر" },
                { id: "all" as const, label: "تمام دوران" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTimeFilter(item.id)}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    timeFilter === item.id
                      ? "bg-white dark:bg-slate-900 shadow-sm text-teal-600 dark:text-teal-400"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <EarningsChart data={earnings.chartData} height={310} isLoading={isLoading} />
        </div>

        {/* Ledger, Payout History & Recent Orders Tabs */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveLedgerTab("TRANSACTIONS")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeLedgerTab === "TRANSACTIONS"
                    ? "bg-teal-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>دفتر کل تراکنش‌ها ({toPersianDigits(earnings.transactions.length)})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveLedgerTab("PAYOUTS")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeLedgerTab === "PAYOUTS"
                    ? "bg-teal-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>درخواست‌های تسویه شبا ({toPersianDigits(earnings.payouts.length)})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveLedgerTab("ORDERS")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeLedgerTab === "ORDERS"
                    ? "bg-teal-600 text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>
                  فروش‌های اخیر ({toPersianDigits(earnings.recentPurchases.length + earnings.recentPrintOrders.length)})
                </span>
              </button>
            </div>

            <Link
              href="/creator"
              className="inline-flex items-center gap-1 text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>بازگشت به مدیریت الگوها</span>
            </Link>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-xs font-bold text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              <span>در حال بارگذاری سوابق مالی...</span>
            </div>
          ) : activeLedgerTab === "TRANSACTIONS" ? (
            earnings.transactions.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-xs text-slate-500">
                هنوز هیچ تراکنش مالی در کیف پول شما ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold">
                      <th className="py-3 px-3">نوع تراکنش</th>
                      <th className="py-3 px-3">مبلغ (تومان)</th>
                      <th className="py-3 px-3">موجودی پس از تراکنش</th>
                      <th className="py-3 px-3">شرح تراکنش</th>
                      <th className="py-3 px-3">تاریخ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {earnings.transactions.map((tx) => {
                      const isCredit = tx.amount > 0;
                      const typeLabel =
                        tx.type === "CREDIT"
                          ? "واریز سهم فروش / چاپ"
                          : tx.type === "PAYOUT"
                          ? "برداشت تسویه شبا"
                          : tx.type === "COMMISSION"
                          ? "کارمزد"
                          : "برداشت";

                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                isCredit
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                                  : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {typeLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 font-bold whitespace-nowrap">
                            <span className={isCredit ? "text-emerald-600" : "text-rose-600"}>
                              {isCredit ? "+" : ""}
                              {formatToman(tx.amount)}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap font-medium">
                            {formatToman(tx.balanceAfter)}
                          </td>
                          <td className="py-3.5 px-3 text-slate-700 dark:text-slate-300 min-w-[240px]">
                            {tx.description}
                          </td>
                          <td className="py-3.5 px-3 text-slate-400 whitespace-nowrap">
                            {formatJalaliDate(tx.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : activeLedgerTab === "PAYOUTS" ? (
            earnings.payouts.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  هنوز درخواست تسویه حسابی ثبت نکرده‌اید
                </p>
                <p className="text-[11px] text-slate-400">
                  هر زمان موجودی قابل برداشت شما به ۱۰۰,۰۰۰ تومان رسید می‌توانید از دکمه «درخواست تسویه به شبا» اقدام کنید.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold">
                      <th className="py-3 px-3">وضعیت</th>
                      <th className="py-3 px-3">مبلغ درخواستی</th>
                      <th className="py-3 px-3">شماره شبا و بانک</th>
                      <th className="py-3 px-3">صاحب حساب</th>
                      <th className="py-3 px-3">تاریخ ثبت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {earnings.payouts.map((po) => {
                      const meta = PAYOUT_STATUS_META[po.status] || PAYOUT_STATUS_META.PENDING;
                      const StatusIcon = meta.Icon;
                      return (
                        <tr
                          key={po.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${meta.badgeClass}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5" />
                              <span>{meta.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-3 font-black text-slate-900 dark:text-white whitespace-nowrap">
                            {formatToman(po.amount)}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="font-mono text-slate-700 dark:text-slate-200" dir="ltr">
                              {po.shebaNumber}
                            </div>
                            {po.bankName && (
                              <div className="text-[11px] text-slate-400 mt-0.5">{po.bankName}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-slate-700 dark:text-slate-300">
                            {po.accountHolderName}
                          </td>
                          <td className="py-3.5 px-3 text-slate-400 whitespace-nowrap">
                            {formatJalaliDate(po.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : earnings.recentPurchases.length === 0 && earnings.recentPrintOrders.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-xs text-slate-500">
              در این بازه زمانی هنوز سفارشی برای الگوهای شما ثبت نشده است.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Digital Purchases */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-emerald-600" />
                  <span>فروش‌های فایل دیجیتال ({toPersianDigits(earnings.recentPurchases.length)})</span>
                </h3>
                {earnings.recentPurchases.length === 0 ? (
                  <p className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    سفارش دیجیتالی ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {earnings.recentPurchases.map((pur) => (
                      <div
                        key={pur.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {pur.pattern?.title || "الگو"}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {formatJalaliDate(pur.createdAt)}
                          </div>
                        </div>
                        <div className="text-left shrink-0">
                          <div className="font-bold text-slate-800 dark:text-slate-200">
                            {pur.pricePaid === 0 ? "رایگان" : formatToman(pur.pricePaid)}
                          </div>
                          <div className="text-[11px] font-bold text-emerald-600">
                            سهم شما: {formatToman(Math.floor(pur.pricePaid * 0.8))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Print Orders */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-indigo-600" />
                  <span>سفارش‌های پرینت پلاتر ({toPersianDigits(earnings.recentPrintOrders.length)})</span>
                </h3>
                {earnings.recentPrintOrders.length === 0 ? (
                  <p className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                    سفارش پرینت‌شده‌ای ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {earnings.recentPrintOrders.map((po) => (
                      <div
                        key={po.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {po.pattern?.title || "الگوی پرینت‌شده"}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            سایز: {po.selectedSizes.map((s) => toPersianDigits(s)).join("، ")} •{" "}
                            {PRINT_ORDER_STATUS_LABELS_FA[po.status] || po.status}
                          </div>
                        </div>
                        <div className="text-left shrink-0">
                          <div className="font-bold text-slate-800 dark:text-slate-200">
                            تعرفه چاپ: {formatToman(po.printCost)}
                          </div>
                          <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                            حق چاپ (۱۵٪): +{formatToman(Math.floor(po.printCost * 0.15))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Payout Request Modal */}
      {isPayoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 space-y-5 text-right"
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  درخواست تسویه به شماره شبا
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  موجودی قابل برداشت: {formatToman(earnings.walletBalanceToman)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClosePayout}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {payoutError && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{payoutError}</span>
              </div>
            )}

            {payoutSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{payoutSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSubmitPayout} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  مبلغ تسویه (تومان) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={payoutAmount}
                    onChange={(e) => {
                      const digits = toLatinDigits(e.target.value).replace(/[^\d]/g, "");
                      setPayoutAmount(digits);
                    }}
                    placeholder="100000"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold text-sm text-left focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <span className="absolute right-4 top-2.5 text-xs text-slate-400">تومان</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>حداقل مبلغ قابل برداشت: {formatToman(100000)}</span>
                  {earnings.walletBalanceToman >= 100000 ? (
                    <button
                      type="button"
                      onClick={() => setPayoutAmount(String(earnings.walletBalanceToman))}
                      className="text-teal-600 hover:underline font-bold"
                    >
                      انتخاب کل موجودی
                    </button>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      موجودی زیر حد نصاب است
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  شماره شبا (۲۶ کاراکتر با IR) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={shebaInput}
                  onChange={(e) => setShebaInput(e.target.value.toUpperCase())}
                  placeholder="IR060560000000012345678901"
                  maxLength={26}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tracking-wider focus:outline-none focus:ring-2 focus:ring-teal-500"
                />

                <div className="flex items-center justify-between text-xs pt-1">
                  {!shebaInput.trim() ? (
                    <span className="text-slate-400 text-[11px]">
                      شماره شبای ۲۶ کاراکتری بدون خط تیره و فاصله وارد شود
                    </span>
                  ) : shebaValidation.valid ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تایید شبا: {shebaValidation.bankName}</span>
                    </span>
                  ) : (
                    <span className="text-rose-500 text-[11px] font-medium">
                      {shebaValidation.error || "فرمت شبا نامعتبر است"}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400 font-mono">
                    {toPersianDigits(shebaInput.trim().length)} / ۲۶
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  نام و نام خانوادگی صاحب حساب <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="نام منطبق با صاحب شماره شبا"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleClosePayout}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingPayout ||
                    !shebaValidation.valid ||
                    parsedPayoutAmount < 100000 ||
                    parsedPayoutAmount > earnings.walletBalanceToman
                  }
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-500/20 disabled:opacity-50 transition-all"
                >
                  {isSubmittingPayout && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmittingPayout ? "در حال ثبت..." : "تایید و ثبت درخواست تسویه"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
