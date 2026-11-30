import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const createCustomRequestSchema = z.object({
  title: z.string().trim().min(2, "عنوان سفارش اختصاصی الزامی است").max(150),
  description: z.string().trim().min(5, "توضیحات مدل و اندازه‌ها را وارد کنید").max(5000),
  referenceImageUrl: z.string().trim().optional().nullable(),
  budgetToman: z.coerce.number().int().min(0, "بودجه نمی‌تواند منفی باشد").default(500000),
  preferredFormat: z
    .enum(["DIGITAL", "PRINT", "DIGITAL_AND_PRINT"])
    .default("DIGITAL_AND_PRINT"),
  aiSummary: z.any().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "احراز هویت الزامی است" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope");

    const where: Prisma.CustomPatternRequestWhereInput =
      scope === "open" && (session.user.role === "CREATOR" || session.user.role === "ADMIN")
        ? { status: "OPEN" }
        : { requesterId: session.user.id };

    const requests = await prisma.customPatternRequest.findMany({
      where,
      include: {
        requester: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, requests });
  } catch (error) {
    console.error("GET /api/custom-requests error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در دریافت درخواست‌های الگوی اختصاصی." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "برای ثبت سفارش طراحی اختصاصی ابتدا وارد شوید." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = createCustomRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors[0]?.message || "اطلاعات درخواست نامعتبر است.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const request = await prisma.customPatternRequest.create({
      data: {
        requesterId: session.user.id,
        title: data.title,
        description: data.description,
        referenceImageUrl: data.referenceImageUrl || null,
        budgetToman: data.budgetToman,
        preferredFormat: data.preferredFormat,
        aiSummary: (data.aiSummary ?? undefined) as Prisma.InputJsonValue | undefined,
        status: "OPEN",
      },
      include: {
        requester: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json({ success: true, request }, { status: 201 });
  } catch (error) {
    console.error("POST /api/custom-requests error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در ثبت درخواست الگوی اختصاصی." },
      { status: 500 }
    );
  }
}
