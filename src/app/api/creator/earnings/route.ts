import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

type NormalizedRange = "30d" | "6m" | "all";

function normalizeRange(raw: string | null): NormalizedRange {
  const val = (raw || "6m").trim().toLowerCase();
  if (val === "30d" || val === "last_30_days") return "30d";
  if (val === "all" || val === "all_time") return "all";
  return "6m";
}

function getRangeStartDate(range: NormalizedRange): Date | undefined {
  const now = new Date();
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  if (range === "6m") {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 6);
    return d;
  }
  return undefined;
}

function formatMonthBucket(date: Date): { sortKey: string; label: string } {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const sortKey = `${yyyy}-${mm}`;

  let label = sortKey;
  try {
    label = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    label = sortKey;
  }

  return { sortKey, label };
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const range = normalizeRange(searchParams.get("range"));
    const startDate = getRangeStartDate(range);

    const dateFilter = startDate ? { gte: startDate } : undefined;

    const [creator, purchases, printOrders, walletTransactions, payoutRequests] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, role: true, shebaNumber: true, walletBalance: true },
      }),
      prisma.purchase.findMany({
        where: {
          pattern: { creatorId: userId },
          status: "COMPLETED",
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          pattern: {
            select: { id: true, title: true, slug: true, price: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.printOrder.findMany({
        where: {
          pattern: { creatorId: userId },
          status: { not: "CANCELLED" },
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          pattern: {
            select: { id: true, title: true, slug: true, printAddonPrice: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.walletTransaction.findMany({
        where: {
          userId,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payoutRequest.findMany({
        where: {
          creatorId: userId,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    if (!creator) {
      return NextResponse.json(
        { success: false, error: "حساب کاربری یافت نشد." },
        { status: 404 }
      );
    }

    const digitalGrossToman = purchases.reduce((sum, p) => sum + (p.pricePaid || 0), 0);
    const printGrossToman = printOrders.reduce((sum, po) => sum + (po.printCost || 0), 0);
    const grossSalesToman = digitalGrossToman + printGrossToman;

    const digitalCreatorNetToman = purchases.reduce(
      (sum, p) => sum + Math.floor((p.pricePaid || 0) * 0.8),
      0
    );
    const printRoyaltyToman = printOrders.reduce(
      (sum, po) => sum + Math.floor((po.printCost || 0) * 0.15),
      0
    );

    const ledgerCreditsToman = walletTransactions
      .filter((tx) => tx.type === "CREDIT" && tx.amount > 0)
      .reduce((sum, tx) => sum + tx.amount, 0);

    const netEarningsToman =
      ledgerCreditsToman > 0 ? ledgerCreditsToman : digitalCreatorNetToman + printRoyaltyToman;

    const pendingPayoutsToman = payoutRequests
      .filter((p) => p.status === "PENDING" || p.status === "APPROVED")
      .reduce((sum, p) => sum + p.amount, 0);

    const paidPayoutsToman = payoutRequests
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + p.amount, 0);

    // Group monthly revenue & net points chronologically
    const monthMap = new Map<
      string,
      { sortKey: string; month: string; revenue: number; net: number }
    >();

    for (const p of purchases) {
      const { sortKey, label } = formatMonthBucket(p.createdAt);
      const bucket = monthMap.get(sortKey) || { sortKey, month: label, revenue: 0, net: 0 };
      bucket.revenue += p.pricePaid || 0;
      bucket.net += Math.floor((p.pricePaid || 0) * 0.8);
      monthMap.set(sortKey, bucket);
    }

    for (const po of printOrders) {
      const { sortKey, label } = formatMonthBucket(po.createdAt);
      const bucket = monthMap.get(sortKey) || { sortKey, month: label, revenue: 0, net: 0 };
      bucket.revenue += po.printCost || 0;
      bucket.net += Math.floor((po.printCost || 0) * 0.15);
      monthMap.set(sortKey, bucket);
    }

    const chartData = Array.from(monthMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map(({ month, revenue, net }) => ({ month, revenue, net }));

    return NextResponse.json({
      success: true,
      range,
      walletBalanceToman: creator.walletBalance,
      shebaNumber: creator.shebaNumber,
      grossSalesToman,
      digitalGrossToman,
      printGrossToman,
      printRoyaltyToman,
      netEarningsToman,
      salesCount: purchases.length,
      printOrderCount: printOrders.length,
      pendingPayoutsToman,
      paidPayoutsToman,
      chartData,
      transactions: walletTransactions,
      payouts: payoutRequests,
      recentPurchases: purchases.slice(0, 20),
      recentPrintOrders: printOrders.slice(0, 20),
    });
  } catch (error) {
    console.error("GET /api/creator/earnings error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در محاسبه گزارش مالی طراح." },
      { status: 500 }
    );
  }
}
