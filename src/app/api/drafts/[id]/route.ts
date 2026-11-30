import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { BlockType, DraftingMethod, Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const updateDraftSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  baseBlock: z.enum(["SKIRT", "BODICE", "SLEEVE", "TROUSER"]).optional(),
  method: z.enum(["MULLER", "METRIC", "GRLAWEIN"]).optional(),
  clientId: z.string().trim().optional().nullable(),
  measurements: z.record(z.any()).optional(),
  adjustments: z.record(z.any()).optional(),
  studioState: z.record(z.any()).optional(),
});

async function findAuthorizedDraft(id: string, userId: string, role?: string) {
  const draft = await prisma.savedDraft.findUnique({
    where: { id },
    include: {
      client: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  });

  if (!draft) {
    return { error: NextResponse.json({ success: false, error: "پیش‌نویس یافت نشد." }, { status: 404 }) };
  }

  if (draft.userId !== userId && role !== "ADMIN") {
    return {
      error: NextResponse.json(
        { success: false, error: "شما مجوز دسترسی به این پیش‌نویس را ندارید." },
        { status: 403 }
      ),
    };
  }

  return { draft };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "احراز هویت الزامی است" }, { status: 401 });
    }

    const { id } = await params;
    const { draft, error } = await findAuthorizedDraft(id, session.user.id, session.user.role);
    if (error) return error;

    return NextResponse.json({ success: true, draft });
  } catch (error) {
    console.error("GET /api/drafts/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در دریافت پیش‌نویس" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "احراز هویت الزامی است" }, { status: 401 });
    }

    const { id } = await params;
    const { draft, error } = await findAuthorizedDraft(id, session.user.id, session.user.role);
    if (error || !draft) return error;

    const body = await req.json().catch(() => ({}));
    const parsed = updateDraftSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0]?.message || "داده‌های نامعتبر" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let clientUpdate: { clientId?: string | null } = {};
    if (data.clientId !== undefined) {
      if (data.clientId === null || data.clientId === "") {
        clientUpdate = { clientId: null };
      } else {
        const client = await prisma.clientProfile.findUnique({
          where: { id: data.clientId },
          select: { id: true, tailorId: true },
        });
        if (!client) {
          return NextResponse.json({ success: false, error: "پرونده مشتری یافت نشد." }, { status: 404 });
        }
        if (client.tailorId !== session.user.id && session.user.role !== "ADMIN") {
          return NextResponse.json(
            { success: false, error: "شما مجوز اتصال این پرونده مشتری را ندارید." },
            { status: 403 }
          );
        }
        clientUpdate = { clientId: client.id };
      }
    }

    const updated = await prisma.savedDraft.update({
      where: { id: draft.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.baseBlock !== undefined ? { baseBlock: data.baseBlock as BlockType } : {}),
        ...(data.method !== undefined ? { method: data.method as DraftingMethod } : {}),
        ...clientUpdate,
        ...(data.measurements !== undefined
          ? { measurements: data.measurements as Prisma.InputJsonValue }
          : {}),
        ...(data.adjustments !== undefined
          ? { adjustments: data.adjustments as Prisma.InputJsonValue }
          : {}),
        ...(data.studioState !== undefined
          ? { studioState: data.studioState as Prisma.InputJsonValue }
          : {}),
      },
      include: {
        client: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return NextResponse.json({ success: true, draft: updated });
  } catch (error) {
    console.error("PATCH /api/drafts/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در ویرایش پیش‌نویس" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "احراز هویت الزامی است" }, { status: 401 });
    }

    const { id } = await params;
    const { draft, error } = await findAuthorizedDraft(id, session.user.id, session.user.role);
    if (error || !draft) return error;

    await prisma.savedDraft.delete({ where: { id: draft.id } });

    return NextResponse.json({
      success: true,
      message: "پیش‌نویس با موفقیت حذف شد.",
    });
  } catch (error) {
    console.error("DELETE /api/drafts/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در حذف پیش‌نویس" },
      { status: 500 }
    );
  }
}
