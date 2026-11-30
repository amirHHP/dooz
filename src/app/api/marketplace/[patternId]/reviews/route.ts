import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "امتیاز باید بین ۱ تا ۵ باشد").max(5, "امتیاز باید بین ۱ تا ۵ باشد"),
  fitFeedback: z.enum(["RUNS_SMALL", "TRUE_TO_SIZE", "RUNS_LARGE"]).default("TRUE_TO_SIZE"),
  title: z.string().trim().max(150).nullable().optional(),
  comment: z.string().trim().min(1, "متن نظر نمی‌تواند خالی باشد").max(2000),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ patternId: string }> }
) {
  try {
    const { patternId } = await params;
    const pattern = await prisma.patternProduct.findFirst({
      where: { OR: [{ id: patternId }, { slug: patternId }] },
      select: { id: true },
    });

    if (!pattern) {
      return NextResponse.json(
        { success: false, error: "الگوی مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    const [reviews, purchases] = await Promise.all([
      prisma.review.findMany({
        where: { patternId: pattern.id },
        include: {
          user: { select: { name: true, email: true, avatar: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.purchase.findMany({
        where: { patternId: pattern.id, status: "COMPLETED" },
        select: { userId: true },
      }),
    ]);

    const verifiedUserIds = new Set(purchases.map((p) => p.userId));
    const enriched = reviews.map((rev) => ({
      ...rev,
      user: {
        name: rev.user.name,
        email: rev.user.email,
        image: rev.user.avatar,
      },
      isVerifiedPurchase: verifiedUserIds.has(rev.userId),
    }));

    return NextResponse.json({ success: true, reviews: enriched });
  } catch (error) {
    console.error("GET /api/marketplace/[patternId]/reviews error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در دریافت نظرات." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ patternId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "برای ثبت نظر ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const { patternId } = await params;
    const pattern = await prisma.patternProduct.findFirst({
      where: { OR: [{ id: patternId }, { slug: patternId }] },
      select: { id: true },
    });

    if (!pattern) {
      return NextResponse.json(
        { success: false, error: "الگوی مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors[0]?.message || "اطلاعات نظر نامعتبر است.",
        },
        { status: 400 }
      );
    }

    const { rating, fitFeedback, title, comment } = parsed.data;

    // Determine verified purchase status from actual Purchase lookup
    const purchase = await prisma.purchase.findFirst({
      where: {
        userId: session.user.id,
        patternId: pattern.id,
        status: "COMPLETED",
      },
      select: { id: true },
    });
    const isVerifiedPurchase = Boolean(purchase);

    const review = await prisma.review.upsert({
      where: {
        userId_patternId: {
          userId: session.user.id,
          patternId: pattern.id,
        },
      },
      update: {
        rating,
        fitFeedback,
        title: title ?? null,
        comment,
      },
      create: {
        userId: session.user.id,
        patternId: pattern.id,
        rating,
        fitFeedback,
        title: title ?? null,
        comment,
      },
      include: {
        user: { select: { name: true, email: true, avatar: true } },
      },
    });

    return NextResponse.json({
      success: true,
      review: {
        ...review,
        user: {
          name: review.user.name,
          email: review.user.email,
          image: review.user.avatar,
        },
        isVerifiedPurchase,
      },
    });
  } catch (error) {
    console.error("POST /api/marketplace/[patternId]/reviews error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در ثبت نظر." },
      { status: 500 }
    );
  }
}
