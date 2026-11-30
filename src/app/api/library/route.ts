import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "برای مشاهده کتابخانه الگوها ابتدا وارد شوید." },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    const [purchases, printOrders, customRequests] = await Promise.all([
      prisma.purchase.findMany({
        where: { userId },
        include: {
          pattern: {
            include: {
              creator: {
                select: { id: true, name: true, email: true, bio: true },
              },
              steps: {
                orderBy: { stepOrder: "asc" },
              },
            },
          },
          printOrders: {
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.printOrder.findMany({
        where: { userId },
        include: {
          pattern: {
            select: {
              id: true,
              title: true,
              slug: true,
              coverImage: true,
              category: true,
              baseBlock: true,
              draftingMethod: true,
              supportedSizes: true,
              fileFormats: true,
              printAddonPrice: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.customPatternRequest.findMany({
        where: { requesterId: userId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      success: true,
      purchases,
      printOrders,
      customRequests,
    });
  } catch (error) {
    console.error("GET /api/library error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در دریافت کتابخانه کاربر." },
      { status: 500 }
    );
  }
}
