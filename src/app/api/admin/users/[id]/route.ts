import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";

const UpdateUserSchema = z.object({
  role: z.enum(["USER", "CREATOR", "ADMIN"]).optional(),
  isActive: z.boolean().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  walletBalance: z.number().int().min(0).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;

  try {
    const raw = await req.json().catch(() => null);
    const parsed = UpdateUserSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "اطلاعات ارسالی نامعتبر است" },
        { status: 400 }
      );
    }

    const { role, isActive, name, walletBalance } = parsed.data;

    if (id === session.user.id) {
      if (role !== undefined && role !== "ADMIN") {
        return NextResponse.json(
          { error: "نمی‌توانید نقش مدیر را از حساب خودتان بردارید" },
          { status: 400 }
        );
      }
      if (isActive === false) {
        return NextResponse.json(
          { error: "نمی‌توانید حساب کاربری خودتان را غیرفعال کنید" },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(role !== undefined ? { role } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(walletBalance !== undefined ? { walletBalance } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        walletBalance: true,
        createdAt: true,
        _count: {
          select: {
            createdPatterns: true,
            purchases: true,
            savedDrafts: true,
            clients: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "اطلاعات کاربر با موفقیت به‌روزرسانی شد",
      user: updated,
    });
  } catch (err) {
    console.error("PATCH /api/admin/users/[id] error:", err);
    return NextResponse.json(
      { error: "خطا در به‌روزرسانی اطلاعات کاربر" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;

  if (id === session.user.id) {
    return NextResponse.json(
      { error: "نمی‌توانید حساب کاربری خودتان را حذف کنید" },
      { status: 400 }
    );
  }

  try {
    await prisma.user.delete({ where: { id } });
    return NextResponse.json({
      success: true,
      message: "کاربر با موفقیت حذف شد",
    });
  } catch (err) {
    console.error("DELETE /api/admin/users/[id] error:", err);
    return NextResponse.json(
      { error: "خطا در حذف کاربر (ممکن است دارای سوابق خرید یا الگوهای مرتبط باشد)" },
      { status: 500 }
    );
  }
}
