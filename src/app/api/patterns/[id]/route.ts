import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, BlockType, Difficulty, DraftingMethod, FitType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const patternStepSchema = z.object({
  stepOrder: z.coerce.number().int().min(1).optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().default(""),
  illustrationUrl: z.string().trim().optional().nullable(),
  technicalDetails: z.any().optional().nullable(),
});

const updatePatternSchema = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  description: z.string().trim().optional(),
  category: z.string().trim().min(1).optional(),
  baseBlock: z.enum(["SKIRT", "BODICE", "SLEEVE", "TROUSER"]).optional().nullable(),
  draftingMethod: z.enum(["MULLER", "METRIC", "GRLAWEIN"]).optional(),
  fitType: z.enum(["TIGHT", "CLASSIC", "LOOSE"]).optional(),
  difficulty: z
    .string()
    .transform((val) => (val === "MASTER" ? "ADVANCED" : val))
    .pipe(z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]))
    .optional(),
  price: z.coerce.number().int().min(0).optional(),
  coverImage: z.string().trim().min(1).optional(),
  galleryImages: z.array(z.string().trim()).optional(),
  technicalFlatFront: z.string().trim().optional(),
  technicalFlatBack: z.string().trim().optional(),
  fabricRequirements: z.any().optional(),
  attachmentType: z.enum(["PARAMETRIC_PRESET", "BLUEPRINT_PDF"]).optional(),
  parametricConfig: z.any().optional().nullable(),
  blueprintPdfUrl: z.string().trim().optional().nullable(),
  printEnabled: z.boolean().optional(),
  printAddonPrice: z.coerce.number().int().min(0).optional(),
  supportedSizes: z.array(z.string().trim().min(1)).optional(),
  hasSeamAllowance: z.boolean().optional(),
  fileFormats: z.array(z.string().trim().min(1)).optional(),
  a4PdfUrl: z.string().trim().optional().nullable(),
  a0PdfUrl: z.string().trim().optional().nullable(),
  dxfFileUrl: z.string().trim().optional().nullable(),
  previewSheetUrl: z.string().trim().optional().nullable(),
  isPublished: z.boolean().optional(),
  isVerified: z.boolean().optional(),
  steps: z.array(patternStepSchema).optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || !id.trim()) {
      return NextResponse.json({ success: false, error: "شناسه الگو نامعتبر است." }, { status: 400 });
    }

    const pattern = await prisma.patternProduct.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        creator: {
          select: { id: true, name: true, email: true, bio: true },
        },
        steps: {
          orderBy: { stepOrder: "asc" },
        },
        reviews: {
          include: {
            user: { select: { name: true, email: true, avatar: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: { reviews: true, purchases: true },
        },
      },
    });

    if (!pattern) {
      return NextResponse.json({ success: false, error: "الگوی مورد نظر یافت نشد." }, { status: 404 });
    }

    if (!pattern.isPublished) {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ success: false, error: "احراز هویت الزامی است." }, { status: 401 });
      }
      if (pattern.creatorId !== session.user.id && session.user.role !== "ADMIN") {
        return NextResponse.json(
          { success: false, error: "شما مجوز مشاهده این پیش‌نویس را ندارید." },
          { status: 403 }
        );
      }
    }

    return NextResponse.json({ success: true, pattern });
  } catch (error) {
    console.error("GET /api/patterns/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در بازیابی اطلاعات الگو." },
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
      return NextResponse.json({ success: false, error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.patternProduct.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json({ success: false, error: "الگوی مورد نظر یافت نشد." }, { status: 404 });
    }

    const isAdmin = session.user.role === "ADMIN";
    if (existing.creatorId !== session.user.id && !isAdmin) {
      return NextResponse.json(
        { success: false, error: "شما مجوز ویرایش این الگو را ندارید." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = updatePatternSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors[0]?.message || "داده‌های ویرایش نامعتبر است.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const { steps, isVerified, ...fields } = data;

    const updated = await prisma.$transaction(async (tx) => {
      if (steps !== undefined) {
        await tx.patternStep.deleteMany({ where: { patternId: existing.id } });
      }

      return tx.patternProduct.update({
        where: { id: existing.id },
        data: {
          ...(fields.title !== undefined ? { title: fields.title } : {}),
          ...(fields.description !== undefined ? { description: fields.description } : {}),
          ...(fields.category !== undefined ? { category: fields.category } : {}),
          ...(fields.baseBlock !== undefined ? { baseBlock: fields.baseBlock as BlockType | null } : {}),
          ...(fields.draftingMethod !== undefined ? { draftingMethod: fields.draftingMethod as DraftingMethod } : {}),
          ...(fields.fitType !== undefined ? { fitType: fields.fitType as FitType } : {}),
          ...(fields.difficulty !== undefined ? { difficulty: fields.difficulty as Difficulty } : {}),
          ...(fields.price !== undefined ? { price: fields.price } : {}),
          ...(fields.coverImage !== undefined ? { coverImage: fields.coverImage } : {}),
          ...(fields.galleryImages !== undefined ? { galleryImages: fields.galleryImages } : {}),
          ...(fields.technicalFlatFront !== undefined ? { technicalFlatFront: fields.technicalFlatFront } : {}),
          ...(fields.technicalFlatBack !== undefined ? { technicalFlatBack: fields.technicalFlatBack } : {}),
          ...(fields.fabricRequirements !== undefined
            ? { fabricRequirements: fields.fabricRequirements as Prisma.InputJsonValue }
            : {}),
          ...(fields.attachmentType !== undefined ? { attachmentType: fields.attachmentType } : {}),
          ...(fields.parametricConfig !== undefined
            ? {
                parametricConfig:
                  fields.parametricConfig === null
                    ? Prisma.JsonNull
                    : (fields.parametricConfig as Prisma.InputJsonValue),
              }
            : {}),
          ...(fields.blueprintPdfUrl !== undefined ? { blueprintPdfUrl: fields.blueprintPdfUrl } : {}),
          ...(fields.printEnabled !== undefined ? { printEnabled: fields.printEnabled } : {}),
          ...(fields.printAddonPrice !== undefined ? { printAddonPrice: fields.printAddonPrice } : {}),
          ...(fields.supportedSizes !== undefined ? { supportedSizes: fields.supportedSizes } : {}),
          ...(fields.hasSeamAllowance !== undefined ? { hasSeamAllowance: fields.hasSeamAllowance } : {}),
          ...(fields.fileFormats !== undefined ? { fileFormats: fields.fileFormats } : {}),
          ...(fields.a4PdfUrl !== undefined ? { a4PdfUrl: fields.a4PdfUrl } : {}),
          ...(fields.a0PdfUrl !== undefined ? { a0PdfUrl: fields.a0PdfUrl } : {}),
          ...(fields.dxfFileUrl !== undefined ? { dxfFileUrl: fields.dxfFileUrl } : {}),
          ...(fields.previewSheetUrl !== undefined ? { previewSheetUrl: fields.previewSheetUrl } : {}),
          ...(fields.isPublished !== undefined ? { isPublished: fields.isPublished } : {}),
          ...(isAdmin && isVerified !== undefined ? { isVerified } : {}),
          ...(steps !== undefined
            ? {
                steps: {
                  create: steps.map((s, idx) => ({
                    stepOrder: s.stepOrder ?? idx + 1,
                    title: s.title,
                    description: s.description,
                    illustrationUrl: s.illustrationUrl || null,
                    technicalDetails: (s.technicalDetails ?? {}) as Prisma.InputJsonValue,
                  })),
                },
              }
            : {}),
        },
        include: {
          creator: {
            select: { id: true, name: true, email: true, bio: true },
          },
          steps: {
            orderBy: { stepOrder: "asc" },
          },
        },
      });
    });

    return NextResponse.json({ success: true, pattern: updated });
  } catch (error) {
    console.error("PATCH /api/patterns/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در ویرایش الگو." },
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
      return NextResponse.json({ success: false, error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.patternProduct.findUnique({
      where: { id },
      include: {
        _count: {
          select: { purchases: true, printOrders: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "الگوی مورد نظر یافت نشد." }, { status: 404 });
    }

    if (existing.creatorId !== session.user.id && session.user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "شما مجوز حذف این الگو را ندارید." },
        { status: 403 }
      );
    }

    if (existing._count.purchases > 0 || existing._count.printOrders > 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "این الگو دارای سابقه خرید یا سفارش چاپ است و قابل حذف کامل نیست. می‌توانید آن را به حالت پیش‌نویس برگردانید.",
        },
        { status: 409 }
      );
    }

    await prisma.patternProduct.delete({ where: { id: existing.id } });

    return NextResponse.json({
      success: true,
      message: "الگو با موفقیت حذف شد.",
    });
  } catch (error) {
    console.error("DELETE /api/patterns/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در حذف الگو." },
      { status: 500 }
    );
  }
}
