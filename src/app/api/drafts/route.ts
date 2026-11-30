import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { BlockType, DraftingMethod, Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const createDraftSchema = z.object({
  title: z.string().trim().min(1, "عنوان پیش‌نویس الزامی است").max(200),
  baseBlock: z.enum(["SKIRT", "BODICE", "SLEEVE", "TROUSER"]),
  method: z.enum(["MULLER", "METRIC", "GRLAWEIN"]).default("MULLER"),
  clientId: z.string().trim().optional().nullable(),
  measurements: z.record(z.any()).default({}),
  adjustments: z.record(z.any()).default({}),
  studioState: z.record(z.any()).default({}),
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
    const clientId = searchParams.get("clientId")?.trim();
    const baseBlock = searchParams.get("baseBlock")?.trim().toUpperCase();

    const drafts = await prisma.savedDraft.findMany({
      where: {
        userId: session.user.id,
        ...(clientId ? { clientId } : {}),
        ...(baseBlock && ["SKIRT", "BODICE", "SLEEVE", "TROUSER"].includes(baseBlock)
          ? { baseBlock: baseBlock as BlockType }
          : {}),
      },
      include: {
        client: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ success: true, drafts });
  } catch (error) {
    console.error("GET /api/drafts error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در دریافت پیش‌نویس‌ها" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "برای ذخیره پیش‌نویس ابتدا وارد شوید." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = createDraftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors[0]?.message || "داده‌های پیش‌نویس نامعتبر است.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let resolvedClientId: string | null = null;

    if (data.clientId) {
      const client = await prisma.clientProfile.findUnique({
        where: { id: data.clientId },
        select: { id: true, tailorId: true },
      });
      if (!client) {
        return NextResponse.json(
          { success: false, error: "پرونده مشتری یافت نشد." },
          { status: 404 }
        );
      }
      if (client.tailorId !== session.user.id && session.user.role !== "ADMIN") {
        return NextResponse.json(
          { success: false, error: "شما مجوز اتصال این پرونده مشتری را ندارید." },
          { status: 403 }
        );
      }
      resolvedClientId = client.id;
    }

    const draft = await prisma.savedDraft.create({
      data: {
        userId: session.user.id,
        clientId: resolvedClientId,
        title: data.title,
        baseBlock: data.baseBlock as BlockType,
        method: data.method as DraftingMethod,
        measurements: data.measurements as Prisma.InputJsonValue,
        adjustments: data.adjustments as Prisma.InputJsonValue,
        studioState: data.studioState as Prisma.InputJsonValue,
      },
      include: {
        client: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return NextResponse.json({ success: true, draft }, { status: 201 });
  } catch (error) {
    console.error("POST /api/drafts error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در ذخیره پیش‌نویس" },
      { status: 500 }
    );
  }
}
