import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { calculatePurchaseSplit } from "@/lib/ledger";
import { toLatinDigits } from "@/lib/format";
import {
  SHIPPING_COST_TOMAN,
  DEFAULT_PRINT_ADDON_TOMAN,
} from "@/lib/cart-pricing";

export const dynamic = "force-dynamic";

const PRINT_ROYALTY_RATE = 0.15;

const checkoutItemSchema = z.object({
  patternId: z.string().min(1, "شناسه الگو الزامی است"),
  deliveryFormat: z.enum(["DIGITAL", "PRINTED"]).default("DIGITAL"),
  selectedSizes: z.array(z.string().trim().min(1)).optional(),
  paperFormat: z.string().trim().optional(),
});

const checkoutRequestSchema = z.object({
  patternId: z.string().trim().optional(),
  items: z.array(checkoutItemSchema).optional(),
  action: z.enum(["PAY", "CANCEL"]).default("PAY"),
  deliveryFormat: z.enum(["DIGITAL", "PRINTED"]).default("DIGITAL"),
  cardNumber: z.string().optional(),
  // Shipping fields when any item uses PRINTED delivery
  recipientName: z.string().trim().optional(),
  recipientPhone: z.string().trim().optional(),
  province: z.string().trim().optional(),
  city: z.string().trim().optional(),
  address: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  selectedSizes: z.array(z.string().trim().min(1)).optional(),
  paperFormat: z.string().trim().optional(),
});

function generateMockGatewayMetadata() {
  const trackingCode = Math.floor(100000 + Math.random() * 900000).toString();
  const refNumber = `${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`;
  const transactionRef = `SHP-${Date.now().toString(36).toUpperCase()}-${trackingCode}`;
  return { trackingCode, refNumber, transactionRef };
}

interface ShippingDetails {
  recipientName: string;
  recipientPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
}

function validateSharedShippingFields(
  data: z.infer<typeof checkoutRequestSchema>
): { valid: true; shipping: ShippingDetails } | { valid: false; error: string } {
  if (!data.recipientName || data.recipientName.length < 2) {
    return { valid: false, error: "نام و نام خانوادگی گیرنده الزامی است." };
  }
  const phone = toLatinDigits(data.recipientPhone || "").replace(/\s+/g, "");
  if (!phone || phone.length < 8) {
    return { valid: false, error: "شماره تماس معتبر گیرنده الزامی است." };
  }
  if (!data.province || data.province.length < 2) {
    return { valid: false, error: "انتخاب استان مقصد الزامی است." };
  }
  if (!data.city || data.city.length < 2) {
    return { valid: false, error: "انتخاب شهر مقصد الزامی است." };
  }
  if (!data.address || data.address.length < 5) {
    return { valid: false, error: "آدرس پستی کامل الزامی است." };
  }
  const postalCode = toLatinDigits(data.postalCode || "").replace(/\D/g, "");
  if (!postalCode || postalCode.length < 5) {
    return { valid: false, error: "کد پستی معتبر الزامی است." };
  }

  return {
    valid: true,
    shipping: {
      recipientName: data.recipientName,
      recipientPhone: phone,
      province: data.province,
      city: data.city,
      address: data.address,
      postalCode,
    },
  };
}

/**
 * POST /api/checkout/sandbox
 * Supports both single-pattern checkout ({ patternId, deliveryFormat, ... })
 * and multi-item cart checkout ({ items: [...], ... }) with single postal shipping fee.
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
    const isCartPayload = Array.isArray(reqData.items) && reqData.items.length > 0;

    const requestedItems = isCartPayload
      ? reqData.items!
      : reqData.patternId
      ? [
          {
            patternId: reqData.patternId,
            deliveryFormat: reqData.deliveryFormat,
            selectedSizes: reqData.selectedSizes,
            paperFormat: reqData.paperFormat,
          },
        ]
      : [];

    if (requestedItems.length === 0) {
      return NextResponse.json(
        { success: false, error: "شناسه الگو یا آیتم‌های سبد خرید الزامی است." },
        { status: 400 }
      );
    }

    // Handle payment simulation cancellation
    if (reqData.action === "CANCEL") {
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

    // Deduplicate requested items by patternId
    const dedupMap = new Map<string, (typeof requestedItems)[number]>();
    for (const item of requestedItems) {
      dedupMap.set(item.patternId, item);
    }
    const uniqueRequested = Array.from(dedupMap.values());

    // Fetch all referenced patterns
    const identifiers = uniqueRequested.map((i) => i.patternId);
    const dbPatterns = await prisma.patternProduct.findMany({
      where: {
        OR: [{ id: { in: identifiers } }, { slug: { in: identifiers } }],
      },
      include: { creator: true },
    });

    const resolvedPatterns = uniqueRequested.map((reqItem) => {
      const pattern = dbPatterns.find(
        (p) => p.id === reqItem.patternId || p.slug === reqItem.patternId
      );
      return { reqItem, pattern };
    });

    const missing = resolvedPatterns.find((r) => !r.pattern);
    if (missing) {
      return NextResponse.json(
        { success: false, error: "الگوی مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    // Validate print-enabled & sizes for any PRINTED items
    const hasPrintedItems = resolvedPatterns.some(
      (r) => r.reqItem.deliveryFormat === "PRINTED"
    );

    let shippingInfo: ShippingDetails | null = null;
    if (hasPrintedItems) {
      for (const { reqItem, pattern } of resolvedPatterns) {
        if (reqItem.deliveryFormat !== "PRINTED") continue;
        if (!pattern!.printEnabled) {
          return NextResponse.json(
            {
              success: false,
              error: `سفارش نسخه چاپی برای الگوی «${pattern!.title}» فعال نمی‌باشد.`,
            },
            { status: 400 }
          );
        }
        if (!Array.isArray(reqItem.selectedSizes) || reqItem.selectedSizes.length === 0) {
          return NextResponse.json(
            {
              success: false,
              error: `حداقل یک سایز برای چاپ الگوی «${pattern!.title}» انتخاب کنید.`,
            },
            { status: 400 }
          );
        }
        const paperFormat = (reqItem.paperFormat || "").trim();
        if (!paperFormat) {
          return NextResponse.json(
            {
              success: false,
              error: "نوع کاغذ چاپ (A0_PLOTTER یا A4_BOOKLET) الزامی است.",
            },
            { status: 400 }
          );
        }
      }

      const validation = validateSharedShippingFields(reqData);
      if (!validation.valid) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400 }
        );
      }
      shippingInfo = validation.shipping;
    }

    // Check existing ownership for all patterns
    const patternIds = resolvedPatterns.map((r) => r.pattern!.id);
    const existingPurchases = await prisma.purchase.findMany({
      where: {
        userId: buyerId,
        patternId: { in: patternIds },
        status: "COMPLETED",
      },
    });
    const existingByPatternId = new Map(
      existingPurchases.map((p) => [p.patternId, p])
    );

    // Preserve exact single-item response when single DIGITAL item already owned
    if (
      !isCartPayload &&
      resolvedPatterns.length === 1 &&
      resolvedPatterns[0].reqItem.deliveryFormat === "DIGITAL"
    ) {
      const onlyPattern = resolvedPatterns[0].pattern!;
      const existing = existingByPatternId.get(onlyPattern.id);
      if (existing) {
        return NextResponse.json({
          success: true,
          alreadyOwned: true,
          deliveryFormat: "DIGITAL",
          patternId: onlyPattern.id,
          message: "این الگو قبلاً توسط شما خریداری شده است.",
          purchaseId: existing.id,
          transactionRef: existing.transactionRef,
          items: [
            {
              patternId: onlyPattern.id,
              slug: onlyPattern.slug,
              title: onlyPattern.title,
              supportedSizes: onlyPattern.supportedSizes,
              fileFormats: onlyPattern.fileFormats,
              deliveryFormat: "DIGITAL",
              alreadyOwnedDigital: true,
              purchaseId: existing.id,
            },
          ],
        });
      }
    }

    const { trackingCode, refNumber, transactionRef } =
      generateMockGatewayMetadata();
    const isSingleItem = resolvedPatterns.length === 1;

    const txSummary = await prisma.$transaction(async (tx) => {
      const creatorBalances = new Map<string, number>();
      let adminBalanceCache: { id: string; walletBalance: number } | null | undefined;

      const getCreatorBalance = async (creatorId: string) => {
        if (creatorBalances.has(creatorId)) {
          return creatorBalances.get(creatorId)!;
        }
        const c = await tx.user.findUnique({
          where: { id: creatorId },
          select: { walletBalance: true },
        });
        const bal = c?.walletBalance ?? 0;
        creatorBalances.set(creatorId, bal);
        return bal;
      };

      const setCreatorBalance = async (creatorId: string, nextBal: number) => {
        creatorBalances.set(creatorId, nextBal);
        await tx.user.update({
          where: { id: creatorId },
          data: { walletBalance: nextBal },
        });
      };

      const getAdminUser = async () => {
        if (adminBalanceCache !== undefined) return adminBalanceCache;
        adminBalanceCache = await tx.user.findFirst({
          where: { role: "ADMIN" },
          select: { id: true, walletBalance: true },
        });
        return adminBalanceCache;
      };

      let totalDigitalPaid = 0;
      let totalPrintCost = 0;
      let totalShippingPaid = 0;
      let totalCreatorEarnings = 0;
      let totalCreatorPrintRoyalty = 0;
      let totalPlatformFee = 0;
      let shippingAssigned = false;

      const createdPrintOrders: any[] = [];
      const receiptItems: Array<{
        patternId: string;
        slug: string;
        title: string;
        supportedSizes: string[];
        fileFormats: string[];
        deliveryFormat: "DIGITAL" | "PRINTED";
        alreadyOwnedDigital: boolean;
        purchaseId: string;
        printOrderId?: string;
        digitalPaidToman: number;
        printCostToman: number;
      }> = [];

      for (let idx = 0; idx < resolvedPatterns.length; idx++) {
        const { reqItem, pattern: pat } = resolvedPatterns[idx];
        const pattern = pat!;
        const existingPurchase = existingByPatternId.get(pattern.id);
        const itemTxRef =
          pattern.price === 0 && !existingPurchase
            ? `FREE-${Date.now().toString(36).toUpperCase()}-${Math.floor(
                1000 + Math.random() * 9000
              )}-${idx}`
            : isSingleItem
            ? transactionRef
            : `${transactionRef}-${idx + 1}`;

        let activePurchase = existingPurchase;
        let digitalPaidToman = 0;

        if (!activePurchase) {
          digitalPaidToman = pattern.price;
          activePurchase = await tx.purchase.create({
            data: {
              userId: buyerId,
              patternId: pattern.id,
              pricePaid: digitalPaidToman,
              deliveryFormat: reqItem.deliveryFormat,
              transactionRef: itemTxRef,
              status: "COMPLETED",
            },
          });

          await tx.patternProduct.update({
            where: { id: pattern.id },
            data: { salesCount: { increment: 1 } },
          });

          if (digitalPaidToman > 0) {
            const split = calculatePurchaseSplit(digitalPaidToman);
            totalDigitalPaid += digitalPaidToman;
            totalCreatorEarnings += split.creatorEarningsToman;
            totalPlatformFee += split.platformFeeToman;

            let cBal = await getCreatorBalance(pattern.creatorId);
            cBal += split.creatorEarningsToman;
            await setCreatorBalance(pattern.creatorId, cBal);

            await tx.walletTransaction.create({
              data: {
                userId: pattern.creatorId,
                amount: split.creatorEarningsToman,
                type: "CREDIT",
                balanceAfter: cBal,
                referenceId: activePurchase.id,
                description: `سهم فروش ۸۰٪ الگوی «${pattern.title}» (کد پیگیری: ${trackingCode})`,
              },
            });

            if (split.platformFeeToman > 0) {
              const adminUser = await getAdminUser();
              if (adminUser) {
                const nextAdminBal = adminUser.walletBalance + split.platformFeeToman;
                adminUser.walletBalance = nextAdminBal;
                await tx.user.update({
                  where: { id: adminUser.id },
                  data: { walletBalance: nextAdminBal },
                });
                await tx.walletTransaction.create({
                  data: {
                    userId: adminUser.id,
                    amount: split.platformFeeToman,
                    type: "COMMISSION",
                    balanceAfter: nextAdminBal,
                    referenceId: activePurchase.id,
                    description: `کارمزد پلتفرم ۲۰٪ از فروش الگوی «${pattern.title}» (پیگیری: ${trackingCode})`,
                  },
                });
              } else {
                await tx.walletTransaction.create({
                  data: {
                    userId: pattern.creatorId,
                    amount: split.platformFeeToman,
                    type: "COMMISSION",
                    balanceAfter: cBal,
                    referenceId: activePurchase.id,
                    description: `کارمزد پلتفرم ۲۰٪ کسر شده از فروش الگوی «${pattern.title}»`,
                  },
                });
              }
            }
          }
        }

        let createdPrintOrder: any = null;
        let itemPrintCost = 0;

        if (reqItem.deliveryFormat === "PRINTED" && shippingInfo) {
          itemPrintCost = pattern.printAddonPrice ?? DEFAULT_PRINT_ADDON_TOMAN;
          const itemShippingCost = shippingAssigned ? 0 : SHIPPING_COST_TOMAN;
          shippingAssigned = true;

          const printTotalForItem = itemPrintCost + itemShippingCost;
          totalPrintCost += itemPrintCost;
          totalShippingPaid += itemShippingCost;

          createdPrintOrder = await tx.printOrder.create({
            data: {
              userId: buyerId,
              patternId: pattern.id,
              purchaseId: activePurchase.id,
              selectedSizes: reqItem.selectedSizes!,
              paperFormat: (reqItem.paperFormat || "A0_PLOTTER").trim(),
              recipientName: shippingInfo.recipientName,
              recipientPhone: shippingInfo.recipientPhone,
              province: shippingInfo.province,
              city: shippingInfo.city,
              address: shippingInfo.address,
              postalCode: shippingInfo.postalCode,
              printCost: itemPrintCost,
              shippingCost: itemShippingCost,
              totalPaid: printTotalForItem,
              status: "PENDING_PRINT",
              trackingCode: `PRT-${trackingCode}`,
            },
          });
          createdPrintOrders.push(createdPrintOrder);

          const creatorPrintRoyalty = Math.floor(itemPrintCost * PRINT_ROYALTY_RATE);
          if (creatorPrintRoyalty > 0) {
            totalCreatorPrintRoyalty += creatorPrintRoyalty;
            totalCreatorEarnings += creatorPrintRoyalty;
            let cBal = await getCreatorBalance(pattern.creatorId);
            cBal += creatorPrintRoyalty;
            await setCreatorBalance(pattern.creatorId, cBal);

            await tx.walletTransaction.create({
              data: {
                userId: pattern.creatorId,
                amount: creatorPrintRoyalty,
                type: "CREDIT",
                balanceAfter: cBal,
                referenceId: createdPrintOrder.id,
                description: `حق‌تالیف ۱۵٪ سفارش چاپ الگوی «${pattern.title}» (کد پیگیری: ${trackingCode})`,
              },
            });
          }
        }

        receiptItems.push({
          patternId: pattern.id,
          slug: pattern.slug,
          title: pattern.title,
          supportedSizes: pattern.supportedSizes,
          fileFormats: pattern.fileFormats,
          deliveryFormat: reqItem.deliveryFormat,
          alreadyOwnedDigital: Boolean(existingPurchase),
          purchaseId: activePurchase.id,
          ...(createdPrintOrder ? { printOrderId: createdPrintOrder.id } : {}),
          digitalPaidToman: digitalPaidToman,
          printCostToman: itemPrintCost,
        });
      }

      return {
        totalDigitalPaid,
        totalPrintCost,
        totalShippingPaid,
        grandTotalPaid: totalDigitalPaid + totalPrintCost + totalShippingPaid,
        totalCreatorEarnings,
        totalCreatorPrintRoyalty,
        totalPlatformFee,
        createdPrintOrders,
        receiptItems,
      };
    });

    const firstItem = txSummary.receiptItems[0];
    const firstPrintOrder = txSummary.createdPrintOrders[0] || null;
    const overallDeliveryFormat: "DIGITAL" | "PRINTED" =
      txSummary.createdPrintOrders.length > 0 ? "PRINTED" : "DIGITAL";

    let successMessage =
      "پرداخت تستی با موفقیت انجام شد و الگو در کتابخانه شما فعال گردید.";
    if (txSummary.grandTotalPaid === 0 && !hasPrintedItems) {
      successMessage =
        resolvedPatterns.length > 1
          ? "الگوهای انتخاب‌شده با موفقیت به کتابخانه شما افزوده شدند."
          : "الگوی رایگان با موفقیت به کتابخانه شما افزوده شد.";
    } else if (hasPrintedItems) {
      successMessage =
        txSummary.receiptItems.length > 1
          ? "سفارش شما ثبت شد؛ فایل‌های دیجیتال در کتابخانه فعال گردیدند و نسخه پرینت‌شده یکجا ارسال می‌شود."
          : "خرید الگو و سفارش چاپ پلاتر با موفقیت ثبت شد و فایل دیجیتال نیز در کتابخانه شما فعال گردید.";
    }

    return NextResponse.json({
      success: true,
      status: "COMPLETED",
      mode: isCartPayload && resolvedPatterns.length > 1 ? "CART" : "SINGLE",
      deliveryFormat: overallDeliveryFormat,
      alreadyOwnedDigital: isSingleItem ? firstItem.alreadyOwnedDigital : undefined,
      purchaseId: firstItem.purchaseId,
      ...(firstPrintOrder
        ? {
            printOrderId: firstPrintOrder.id,
            printOrder: firstPrintOrder,
          }
        : {}),
      printOrders: txSummary.createdPrintOrders,
      items: txSummary.receiptItems,
      patternId: firstItem.patternId,
      buyerId,
      patternPriceToman: txSummary.totalDigitalPaid,
      printCostToman: txSummary.totalPrintCost,
      shippingCostToman: txSummary.totalShippingPaid,
      totalPriceToman: txSummary.grandTotalPaid,
      creatorEarningsToman: txSummary.totalCreatorEarnings,
      creatorPrintRoyaltyToman: txSummary.totalCreatorPrintRoyalty,
      platformFeeToman: txSummary.totalPlatformFee,
      transactionRef:
        txSummary.grandTotalPaid === 0 && !hasPrintedItems && isSingleItem
          ? `FREE-${Date.now().toString(36).toUpperCase()}`
          : transactionRef,
      trackingCode,
      gatewayRefNumber: refNumber,
      gateway: "SAMAN_ELECTRONIC_PAYMENT_SIMULATOR",
      message: successMessage,
    });
  } catch (error) {
    console.error("Sandbox checkout transaction error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در انجام تراکنش مالی شبیه‌ساز پرداخت." },
      { status: 500 }
    );
  }
}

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
