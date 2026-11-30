import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { validateSheba } from "@/lib/ledger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { error: "کاربر احراز هویت نشده است" },
        { status: 401 }
      );
    }

    const payouts = await prisma.payoutRequest.findMany({
      where: { creatorId: userId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, payouts });
  } catch (err: any) {
    console.error("GET /api/payouts error:", err);
    return NextResponse.json(
      { error: "خطا در دریافت لیست تسویه‌ها" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const creatorId = session?.user?.id;

    if (!creatorId) {
      return NextResponse.json(
        { error: "جهت ثبت درخواست تسویه، ورود به حساب الزامی است" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const amount = Math.round(Number(body.amount) || 0);
    const shebaNumber = String(body.shebaNumber || "").trim();
    const accountHolderName = String(body.accountHolderName || "").trim();

    // 1. Minimum amount validation
    if (amount < 100000) {
      return NextResponse.json(
        { error: "حداقل مبلغ تسویه ۱۰۰,۰۰۰ تومان می‌باشد" },
        { status: 400 }
      );
    }

    // 2. Sheba validation via ISO 7064 Mod 97-10
    const shebaVal = validateSheba(shebaNumber);
    if (!shebaVal.valid) {
      return NextResponse.json(
        { error: shebaVal.error || "شماره شبا نامعتبر است" },
        { status: 400 }
      );
    }

    // 3. Check creator existence and balance
    const creator = await prisma.user.findUnique({
      where: { id: creatorId },
    });

    if (!creator) {
      return NextResponse.json(
        { error: "کاربر سازنده یافت نشد" },
        { status: 404 }
      );
    }

    if (amount > creator.walletBalance) {
      return NextResponse.json(
        { error: "مبلغ درخواستی بیشتر از موجودی قابل تسویه است" },
        { status: 400 }
      );
    }

    // 4. Atomic execution with balance guard
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: creatorId,
          walletBalance: { gte: amount },
        },
        data: {
          walletBalance: { decrement: amount },
        },
      });

      if (updated.count === 0) {
        throw new Error("INSUFFICIENT_BALANCE");
      }

      const updatedUser = await tx.user.findUniqueOrThrow({
        where: { id: creatorId },
        select: { walletBalance: true },
      });

      const payout = await tx.payoutRequest.create({
        data: {
          creatorId,
          amount,
          shebaNumber: shebaVal.sheba || shebaNumber,
          accountHolderName: accountHolderName || creator.name,
          bankName: shebaVal.bankName || "بانک نامشخص",
          status: "PENDING",
        },
      });

      const walletTx = await tx.walletTransaction.create({
        data: {
          userId: creatorId,
          amount: -amount,
          type: "PAYOUT",
          balanceAfter: updatedUser.walletBalance,
          referenceId: payout.id,
          description: `درخواست تسویه به شماره شبا ${shebaVal.sheba} (${shebaVal.bankName})`,
        },
      });

      return { payout, newBalance: updatedUser.walletBalance, walletTx };
    });

    return NextResponse.json({
      success: true,
      payout: result.payout,
      walletBalance: result.newBalance,
    });
  } catch (err: any) {
    if (err?.message === "INSUFFICIENT_BALANCE") {
      return NextResponse.json(
        { error: "مبلغ درخواستی بیشتر از موجودی قابل تسویه است" },
        { status: 400 }
      );
    }
    console.error("POST /api/payouts error:", err);
    return NextResponse.json(
      { error: "خطا در پردازش درخواست تسویه حساب: " + (err.message || "") },
      { status: 500 }
    );
  }
}
