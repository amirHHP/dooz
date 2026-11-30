import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculatePurchaseSplit } from "@/lib/ledger";
import { toLatinDigits } from "@/lib/format";

export const dynamic = "force-dynamic";

const PRINT_SHIPPING_COST_TOMAN = 55000;
const PRINT_ROYALTY_RATE = 0.15;

const checkoutRequestSchema = z.object({
  patternId: z.string().min(1, "شناسه الگو الزامی است"),
  action: z.enum(["PAY", "CANCEL"]).default("PAY"),
  deliveryFormat: z.enum(["DIGITAL", "PRINTED"]).default("DIGITAL"),
  cardNumber: z.string().optional(),
  // Required when deliveryFormat === "PRINTED"
  recipientName: z.string().trim().optional(),
  recipientPhone: z.string().trim().optional(),
  province: z.string().trim().optional(),
  city: z.string().trim().optional(),
  address: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  selectedSizes: z.array(z.string().trim().min(1)).optional(),
  paperFormat: z.string().trim().optional(),
});

/**
 * Generates simulated Iranian banking reference numbers (Shaparak / Saman Electronic Payment).
 */
function generateMockGatewayMetadata() {
  const trackingCode = Math.floor(100000 + Math.random() * 900000).toString();
  const refNumber = `${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`;
  const transactionRef = `SHP-${Date.now().toString(36).toUpperCase()}-${trackingCode}`;
  return { trackingCode, refNumber, transactionRef };
}

interface PrintShippingInfo {
  recipientName: string;
  recipientPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  selectedSizes: string[];
  paperFormat: string;
}

function validatePrintShippingFields(
  data: z.infer<typeof checkoutRequestSchema>
): { valid: true; shipping: PrintShippingInfo } | { valid: false; error: string } {
  if (!data.recipientName || data.recipientName.length < 2) {
    return { valid: false as const, error: "نام و نام خانوادگی گیرنده الزامی است." };
  }
  const phone = toLatinDigits(data.recipientPhone || "").replace(/\s+/g, "");
  if (!phone || phone.length < 8) {
    return { valid: false as const, error: "شماره تماس معتبر گیرنده الزامی است." };
  }
  if (!data.province || data.province.length < 2) {
    return { valid: false as const, error: "انتخاب استان مقصد الزامی است." };
  }
  if (!data.city || data.city.length < 2) {
    return { valid: false as const, error: "انتخاب شهر مقصد الزامی است." };
  }
  if (!data.address || data.address.length < 5) {
    return { valid: false as const, error: "آدرس پستی کامل الزامی است." };
  }
  const postalCode = toLatinDigits(data.postalCode || "").replace(/\D/g, "");
  if (!postalCode || postalCode.length < 5) {
    return { valid: false as const, error: "کد پستی معتبر الزامی است." };
  }
  if (!Array.isArray(data.selectedSizes) || data.selectedSizes.length === 0) {
    return { valid: false as const, error: "حداقل یک سایز برای چاپ باید انتخاب شود." };
  }
  const paperFormat = (data.paperFormat || "").trim();
  if (!paperFormat) {
    return { valid: false as const, error: "نوع کاغذ چاپ (A0_PLOTTER یا A4_TILED) الزامی است." };
  }

  return {
    valid: true as const,
    shipping: {
      recipientName: data.recipientName,
      recipientPhone: phone,
      province: data.province,
      city: data.city,
      address: data.address,
      postalCode,
      selectedSizes: data.selectedSizes,
      paperFormat,
    },
  };
}

/**
 * POST /api/checkout/sandbox
 * Simulates Iranian payment gateway transaction callback.
 * Supports DIGITAL and PRINTED delivery formats with atomic Purchase, PrintOrder, and Ledger updates.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }
    const buyerId = session.user.id;

    const body = await req.json().catch(() => ({}));
    const parseResult = checkoutRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.errors[0]?.message || "داده‌های ورودی نامعتبر است",
        },
        { status: 400 }
      );
    }

    const reqData = parseResult.data;
    const { patternId, action, deliveryFormat } = reqData;

    // Handle payment simulation cancellation
    if (action === "CANCEL") {
      return NextResponse.json(
        {
          success: false,
          status: "FAILED",
          error: "عملیات پرداخت توسط کاربر لغو گردید.",
          transactionRef: `SHP-CANCEL-${Date.now()}`,
        },
        { status: 400 }
      );
    }

    // Retrieve pattern and creator details
    const pattern = await prisma.patternProduct.findFirst({
      where: { OR: [{ id: patternId }, { slug: patternId }] },
      include: { creator: true },
    });

    if (!pattern) {
      return NextResponse.json(
        { success: false, error: "الگوی مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    // Check if buyer already owns this pattern
    const existingPurchase = await prisma.purchase.findFirst({
      where: {
        userId: buyerId,
        patternId: pattern.id,
        status: "COMPLETED",
      },
    });

    // If DIGITAL and already owned, return existing ownership cleanly
    if (deliveryFormat === "DIGITAL" && existingPurchase) {
      return NextResponse.json({
        success: true,
        alreadyOwned: true,
        message: "این الگو قبلاً توسط شما خریداری شده است.",
        purchaseId: existingPurchase.id,
        transactionRef: existingPurchase.transactionRef,
      });
    }

    // Validate print-on-demand shipping payload if PRINTED
    let shippingInfo: PrintShippingInfo | null = null;
    if (deliveryFormat === "PRINTED") {
      if (!pattern.printEnabled) {
        return NextResponse.json(
          { success: false, error: "سفارش نسخه چاپی برای این الگو فعال نمی‌باشد." },
          { status: 400 }
        );
      }

      const validation = validatePrintShippingFields(reqData);
      if (!validation.valid) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400 }
        );
      }
      shippingInfo = validation.shipping;
    }

    const { trackingCode, refNumber, transactionRef } = generateMockGatewayMetadata();

    // =========================================================================
    // CASE A: Buyer ALREADY owns DIGITAL -> order PRINTED PrintOrder only
    // =========================================================================
    if (deliveryFormat === "PRINTED" && existingPurchase && shippingInfo) {
      const printCost = pattern.printAddonPrice;
      const shippingCost = PRINT_SHIPPING_COST_TOMAN;
      const totalPaid = printCost + shippingCost;
      const creatorPrintRoyalty = Math.floor(printCost * PRINT_ROYALTY_RATE);

      const printResult = await prisma.$transaction(async (tx) => {
        const printOrder = await tx.printOrder.create({
          data: {
            userId: buyerId,
            patternId: pattern.id,
            purchaseId: existingPurchase.id,
            selectedSizes: shippingInfo.selectedSizes,
            paperFormat: shippingInfo.paperFormat,
            recipientName: shippingInfo.recipientName,
            recipientPhone: shippingInfo.recipientPhone,
            province: shippingInfo.province,
            city: shippingInfo.city,
            address: shippingInfo.address,
            postalCode: shippingInfo.postalCode,
            printCost,
            shippingCost,
            totalPaid,
            status: "PENDING_PRINT",
            trackingCode: `PRT-${trackingCode}`,
          },
        });

        if (creatorPrintRoyalty > 0) {
          const creator = await tx.user.findUnique({
            where: { id: pattern.creatorId },
            select: { walletBalance: true },
          });
          const newBalance = (creator?.walletBalance ?? 0) + creatorPrintRoyalty;

          await tx.user.update({
            where: { id: pattern.creatorId },
            data: { walletBalance: newBalance },
          });

          await tx.walletTransaction.create({
            data: {
              userId: pattern.creatorId,
              amount: creatorPrintRoyalty,
              type: "CREDIT",
              balanceAfter: newBalance,
              referenceId: printOrder.id,
              description: `حق‌تالیف ۱۵٪ سفارش چاپ الگوی «${pattern.title}» (کد پیگیری: ${trackingCode})`,
            },
          });
        }

        return { printOrder };
      });

      return NextResponse.json({
        success: true,
        status: "COMPLETED",
        deliveryFormat: "PRINTED",
        alreadyOwnedDigital: true,
        purchaseId: existingPurchase.id,
        printOrderId: printResult.printOrder.id,
        printOrder: printResult.printOrder,
        patternId: pattern.id,
        buyerId,
        patternPriceToman: 0,
        printCostToman: printCost,
        shippingCostToman: shippingCost,
        totalPriceToman: totalPaid,
        creatorEarningsToman: creatorPrintRoyalty,
        creatorPrintRoyaltyToman: creatorPrintRoyalty,
        platformFeeToman: 0,
        transactionRef,
        trackingCode,
        gatewayRefNumber: refNumber,
        gateway: "SAMAN_ELECTRONIC_PAYMENT_SIMULATOR",
        message: "سفارش چاپ پلاتر الگو با موفقیت ثبت شد و به صف چاپ ارسال گردید.",
      });
    }

    // =========================================================================
    // CASE B: New DIGITAL Purchase (Free or Paid)
    // =========================================================================
    if (deliveryFormat === "DIGITAL") {
      const totalPrice = pattern.price;

      if (totalPrice === 0) {
        const freeTransactionRef = `FREE-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const purchase = await prisma.$transaction(async (tx) => {
          const p = await tx.purchase.create({
            data: {
              userId: buyerId,
              patternId: pattern.id,
              pricePaid: 0,
              deliveryFormat: "DIGITAL",
              transactionRef: freeTransactionRef,
              status: "COMPLETED",
            },
          });

          await tx.patternProduct.update({
            where: { id: pattern.id },
            data: { salesCount: { increment: 1 } },
          });

          return p;
        });

        return NextResponse.json({
          success: true,
          status: "COMPLETED",
          deliveryFormat: "DIGITAL",
          purchaseId: purchase.id,
          patternId: pattern.id,
          buyerId,
          totalPriceToman: 0,
          creatorEarningsToman: 0,
          platformFeeToman: 0,
          transactionRef: freeTransactionRef,
          message: "الگوی رایگان با موفقیت به کتابخانه شما افزوده شد.",
        });
      }

      const split = calculatePurchaseSplit(totalPrice);

      const transactionResult = await prisma.$transaction(async (tx) => {
        const purchase = await tx.purchase.create({
          data: {
            userId: buyerId,
            patternId: pattern.id,
            pricePaid: totalPrice,
            deliveryFormat: "DIGITAL",
            transactionRef,
            status: "COMPLETED",
          },
        });

        const creator = await tx.user.findUnique({
          where: { id: pattern.creatorId },
          select: { id: true, walletBalance: true },
        });
        const creatorNewBalance = (creator?.walletBalance ?? 0) + split.creatorEarningsToman;

        await tx.user.update({
          where: { id: pattern.creatorId },
          data: { walletBalance: creatorNewBalance },
        });

        const creatorLedger = await tx.walletTransaction.create({
          data: {
            userId: pattern.creatorId,
            amount: split.creatorEarningsToman,
            type: "CREDIT",
            balanceAfter: creatorNewBalance,
            referenceId: purchase.id,
            description: `سهم فروش ۸۰٪ الگوی «${pattern.title}» (کد پیگیری: ${trackingCode})`,
          },
        });

        const adminUser = await tx.user.findFirst({
          where: { role: "ADMIN" },
          select: { id: true, walletBalance: true },
        });

        let platformLedger;
        if (adminUser) {
          const adminNewBalance = adminUser.walletBalance + split.platformFeeToman;
          await tx.user.update({
            where: { id: adminUser.id },
            data: { walletBalance: adminNewBalance },
          });

          platformLedger = await tx.walletTransaction.create({
            data: {
              userId: adminUser.id,
              amount: split.platformFeeToman,
              type: "COMMISSION",
              balanceAfter: adminNewBalance,
              referenceId: purchase.id,
              description: `کارمزد پلتفرم ۲۰٪ از فروش الگوی «${pattern.title}» (پیگیری: ${trackingCode})`,
            },
          });
        } else {
          platformLedger = await tx.walletTransaction.create({
            data: {
              userId: pattern.creatorId,
              amount: split.platformFeeToman,
              type: "COMMISSION",
              balanceAfter: creatorNewBalance,
              referenceId: purchase.id,
              description: `کارمزد پلتفرم ۲۰٪ کسر شده از فروش الگوی «${pattern.title}»`,
            },
          });
        }

        await tx.patternProduct.update({
          where: { id: pattern.id },
          data: { salesCount: { increment: 1 } },
        });

        return { purchase, creatorLedger, platformLedger };
      });

      return NextResponse.json({
        success: true,
        status: "COMPLETED",
        deliveryFormat: "DIGITAL",
        purchaseId: transactionResult.purchase.id,
        patternId: pattern.id,
        buyerId,
        totalPriceToman: totalPrice,
        creatorEarningsToman: split.creatorEarningsToman,
        platformFeeToman: split.platformFeeToman,
        transactionRef,
        trackingCode,
        gatewayRefNumber: refNumber,
        gateway: "SAMAN_ELECTRONIC_PAYMENT_SIMULATOR",
        message: "پرداخت تستی با موفقیت انجام شد و الگو در کتابخانه شما فعال گردید.",
      });
    }

    // =========================================================================
    // CASE C: New buyer chooses PRINTED (atomic Purchase + PrintOrder + 80/20 + 15% print royalty)
    // =========================================================================
    const patternPrice = pattern.price;
    const printCost = pattern.printAddonPrice;
    const shippingCost = PRINT_SHIPPING_COST_TOMAN;
    const printOrderTotal = printCost + shippingCost;
    const grandTotalPaid = patternPrice + printOrderTotal;

    const split = calculatePurchaseSplit(patternPrice);
    const creatorPrintRoyalty = Math.floor(printCost * PRINT_ROYALTY_RATE);
    const totalCreatorCredit = split.creatorEarningsToman + creatorPrintRoyalty;

    const printedResult = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.create({
        data: {
          userId: buyerId,
          patternId: pattern.id,
          pricePaid: patternPrice,
          deliveryFormat: "PRINTED",
          transactionRef,
          status: "COMPLETED",
        },
      });

      const printOrder = await tx.printOrder.create({
        data: {
          userId: buyerId,
          patternId: pattern.id,
          purchaseId: purchase.id,
          selectedSizes: shippingInfo!.selectedSizes,
          paperFormat: shippingInfo!.paperFormat,
          recipientName: shippingInfo!.recipientName,
          recipientPhone: shippingInfo!.recipientPhone,
          province: shippingInfo!.province,
          city: shippingInfo!.city,
          address: shippingInfo!.address,
          postalCode: shippingInfo!.postalCode,
          printCost,
          shippingCost,
          totalPaid: printOrderTotal,
          status: "PENDING_PRINT",
          trackingCode: `PRT-${trackingCode}`,
        },
      });

      const creator = await tx.user.findUnique({
        where: { id: pattern.creatorId },
        select: { id: true, walletBalance: true },
      });
      let runningCreatorBalance = creator?.walletBalance ?? 0;

      if (totalCreatorCredit > 0) {
        await tx.user.update({
          where: { id: pattern.creatorId },
          data: { walletBalance: runningCreatorBalance + totalCreatorCredit },
        });
      }

      if (split.creatorEarningsToman > 0) {
        runningCreatorBalance += split.creatorEarningsToman;
        await tx.walletTransaction.create({
          data: {
            userId: pattern.creatorId,
            amount: split.creatorEarningsToman,
            type: "CREDIT",
            balanceAfter: runningCreatorBalance,
            referenceId: purchase.id,
            description: `سهم فروش ۸۰٪ الگوی «${pattern.title}» (کد پیگیری: ${trackingCode})`,
          },
        });
      }

      if (creatorPrintRoyalty > 0) {
        runningCreatorBalance += creatorPrintRoyalty;
        await tx.walletTransaction.create({
          data: {
            userId: pattern.creatorId,
            amount: creatorPrintRoyalty,
            type: "CREDIT",
            balanceAfter: runningCreatorBalance,
            referenceId: printOrder.id,
            description: `حق‌تالیف ۱۵٪ سفارش چاپ الگوی «${pattern.title}» (کد پیگیری: ${trackingCode})`,
          },
        });
      }

      if (split.platformFeeToman > 0) {
        const adminUser = await tx.user.findFirst({
          where: { role: "ADMIN" },
          select: { id: true, walletBalance: true },
        });

        if (adminUser) {
          const adminNewBalance = adminUser.walletBalance + split.platformFeeToman;
          await tx.user.update({
            where: { id: adminUser.id },
            data: { walletBalance: adminNewBalance },
          });

          await tx.walletTransaction.create({
            data: {
              userId: adminUser.id,
              amount: split.platformFeeToman,
              type: "COMMISSION",
              balanceAfter: adminNewBalance,
              referenceId: purchase.id,
              description: `کارمزد پلتفرم ۲۰٪ از فروش الگوی «${pattern.title}» (پیگیری: ${trackingCode})`,
            },
          });
        } else {
          await tx.walletTransaction.create({
            data: {
              userId: pattern.creatorId,
              amount: split.platformFeeToman,
              type: "COMMISSION",
              balanceAfter: runningCreatorBalance,
              referenceId: purchase.id,
              description: `کارمزد پلتفرم ۲۰٪ کسر شده از فروش الگوی «${pattern.title}»`,
            },
          });
        }
      }

      await tx.patternProduct.update({
        where: { id: pattern.id },
        data: { salesCount: { increment: 1 } },
      });

      return { purchase, printOrder };
    });

    return NextResponse.json({
      success: true,
      status: "COMPLETED",
      deliveryFormat: "PRINTED",
      purchaseId: printedResult.purchase.id,
      printOrderId: printedResult.printOrder.id,
      printOrder: printedResult.printOrder,
      patternId: pattern.id,
      buyerId,
      patternPriceToman: patternPrice,
      printCostToman: printCost,
      shippingCostToman: shippingCost,
      totalPriceToman: grandTotalPaid,
      creatorEarningsToman: totalCreatorCredit,
      creatorDigitalEarningsToman: split.creatorEarningsToman,
      creatorPrintRoyaltyToman: creatorPrintRoyalty,
      platformFeeToman: split.platformFeeToman,
      transactionRef,
      trackingCode,
      gatewayRefNumber: refNumber,
      gateway: "SAMAN_ELECTRONIC_PAYMENT_SIMULATOR",
      message: "خرید الگو و سفارش چاپ پلاتر با موفقیت ثبت شد و فایل دیجیتال نیز در کتابخانه شما فعال گردید.",
    });
  } catch (error) {
    console.error("Sandbox checkout transaction error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در انجام تراکنش مالی شبیه‌ساز پرداخت." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/checkout/sandbox?transactionRef=...
 * Inspects transaction status for client confirmation.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const transactionRef = searchParams.get("transactionRef");

  if (!transactionRef) {
    return NextResponse.json(
      { success: false, error: "کد پیگیری تراکنش الزامی است." },
      { status: 400 }
    );
  }

  const purchase = await prisma.purchase.findUnique({
    where: { transactionRef },
    include: {
      pattern: {
        select: { id: true, title: true, slug: true, price: true, coverImage: true },
      },
      printOrders: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!purchase) {
    return NextResponse.json(
      { success: false, error: "تراکنش یافت نشد." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    purchase,
  });
}
