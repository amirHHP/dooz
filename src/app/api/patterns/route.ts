import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma, BlockType, Difficulty, DraftingMethod, FitType } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const DEFAULT_FLAT_FRONT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%"><rect width="400" height="500" fill="#F8FAFC"/><path d="M140,80 L200,115 L260,80 L300,130 L270,165 L278,380 L122,380 L130,165 L100,130 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2"/><line x1="200" y1="115" x2="200" y2="380" stroke="#475569" stroke-width="1.4" stroke-dasharray="4,3"/></svg>`;
const DEFAULT_FLAT_BACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%"><rect width="400" height="500" fill="#F8FAFC"/><path d="M140,80 Q200,90 260,80 L300,130 L270,165 L278,380 L122,380 L130,165 L100,130 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.2"/><line x1="200" y1="85" x2="200" y2="380" stroke="#0F172A" stroke-width="1.6"/></svg>`;

const patternStepSchema = z.object({
  stepOrder: z.coerce.number().int().min(1).optional(),
  title: z.string().trim().min(1, "عنوان مرحله الزامی است").max(200),
  description: z.string().trim().default(""),
  illustrationUrl: z.string().trim().optional().nullable(),
  technicalDetails: z.any().optional().nullable(),
});

const createPatternSchema = z.object({
  title: z.string().trim().min(1, "عنوان الگو الزامی است").max(150),
  slug: z.string().trim().optional(),
  description: z.string().trim().default(""),
  category: z.string().trim().min(1).default("OUTERWEAR"),
  baseBlock: z.enum(["SKIRT", "BODICE", "SLEEVE", "TROUSER"]).optional().nullable(),
  draftingMethod: z.enum(["MULLER", "METRIC", "GRLAWEIN"]).default("MULLER"),
  fitType: z.enum(["TIGHT", "CLASSIC", "LOOSE"]).default("CLASSIC"),
  difficulty: z
    .string()
    .transform((val) => (val === "MASTER" ? "ADVANCED" : val))
    .pipe(z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]))
    .default("INTERMEDIATE"),
  price: z.coerce.number().int().min(0, "قیمت نمی‌تواند منفی باشد").default(0),
  coverImage: z.string().trim().min(1).default("/images/patterns/default-pattern.svg"),
  galleryImages: z.array(z.string().trim()).default([]),
  technicalFlatFront: z.string().trim().optional(),
  technicalFlatBack: z.string().trim().optional(),
  fabricRequirements: z.any().optional(),
  attachmentType: z.enum(["PARAMETRIC_PRESET", "BLUEPRINT_PDF"]).default("PARAMETRIC_PRESET"),
  parametricConfig: z.any().optional().nullable(),
  blueprintPdfUrl: z.string().trim().optional().nullable(),
  printEnabled: z.boolean().default(true),
  printAddonPrice: z.coerce.number().int().min(0).default(140000),
  supportedSizes: z.array(z.string().trim().min(1)).default(["36", "38", "40", "42", "44", "46"]),
  hasSeamAllowance: z.boolean().default(true),
  fileFormats: z.array(z.string().trim().min(1)).default(["A4_PDF", "A0_PDF"]),
  a4PdfUrl: z.string().trim().optional().nullable(),
  a0PdfUrl: z.string().trim().optional().nullable(),
  dxfFileUrl: z.string().trim().optional().nullable(),
  previewSheetUrl: z.string().trim().optional().nullable(),
  isPublished: z.boolean().default(true),
  steps: z.array(patternStepSchema).default([]),
});

function toAsciiSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function generateUniqueSlug(rawSlug: string | undefined, title: string): Promise<string> {
  const fromSlug = rawSlug ? toAsciiSlug(rawSlug) : "";
  const fromTitle = toAsciiSlug(title);
  const base = fromSlug || fromTitle || `pattern-${Date.now().toString(36)}`;

  let candidate = base;
  let attempts = 0;
  while (attempts < 10) {
    const existing = await prisma.patternProduct.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    attempts += 1;
    const suffix = Math.random().toString(36).slice(2, 6);
    candidate = `${base}-${suffix}`;
  }

  return `${base}-${Date.now().toString(36)}`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mine = searchParams.get("mine") === "true";
    const category = searchParams.get("category")?.trim();
    const methodParam = (searchParams.get("method") || searchParams.get("draftingMethod"))?.trim().toUpperCase();
    const difficultyParam = searchParams.get("difficulty")?.trim().toUpperCase();
    const fitParam = searchParams.get("fitType")?.trim().toUpperCase();
    const blockParam = searchParams.get("baseBlock")?.trim().toUpperCase();
    const sizeParam = searchParams.get("size")?.trim();
    const isFreeParam = searchParams.get("isFree");
    const maxPriceParam = searchParams.get("maxPrice");
    const printEnabledParam = searchParams.get("printEnabled");
    const q = searchParams.get("q")?.trim();
    const sort = searchParams.get("sort")?.trim();

    const where: Prisma.PatternProductWhereInput = {};

    if (mine) {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json(
          { success: false, error: "احراز هویت الزامی است" },
          { status: 401 }
        );
      }
      where.creatorId = session.user.id;
    } else {
      where.isPublished = true;
    }

    if (category) {
      where.category = category;
    }

    if (methodParam && ["MULLER", "METRIC", "GRLAWEIN"].includes(methodParam)) {
      where.draftingMethod = methodParam as DraftingMethod;
    }

    if (difficultyParam) {
      const mappedDifficulty = difficultyParam === "MASTER" ? "ADVANCED" : difficultyParam;
      if (["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(mappedDifficulty)) {
        where.difficulty = mappedDifficulty as Difficulty;
      }
    }

    if (fitParam && ["TIGHT", "CLASSIC", "LOOSE"].includes(fitParam)) {
      where.fitType = fitParam as FitType;
    }

    if (blockParam && ["SKIRT", "BODICE", "SLEEVE", "TROUSER"].includes(blockParam)) {
      where.baseBlock = blockParam as BlockType;
    }

    if (sizeParam) {
      where.supportedSizes = { has: sizeParam };
    }

    if (isFreeParam === "true") {
      where.price = 0;
    } else if (isFreeParam === "false") {
      where.price = { gt: 0 };
    }

    if (maxPriceParam !== null && maxPriceParam !== "") {
      const maxPriceNum = Number(maxPriceParam);
      if (Number.isFinite(maxPriceNum) && maxPriceNum >= 0) {
        where.price =
          isFreeParam === "false"
            ? { gt: 0, lte: maxPriceNum }
            : { lte: maxPriceNum };
      }
    }

    if (printEnabledParam === "true") {
      where.printEnabled = true;
    }

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ];
    }

    let orderBy: Prisma.PatternProductOrderByWithRelationInput = { createdAt: "desc" };
    if (sort === "popular") orderBy = { salesCount: "desc" };
    else if (sort === "price_asc") orderBy = { price: "asc" };
    else if (sort === "price_desc") orderBy = { price: "desc" };

    const patterns = await prisma.patternProduct.findMany({
      where,
      include: {
        creator: {
          select: { id: true, name: true, email: true, bio: true },
        },
        steps: {
          orderBy: { stepOrder: "asc" },
        },
        reviews: {
          select: {
            id: true,
            userId: true,
            rating: true,
            fitFeedback: true,
            title: true,
            comment: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: { reviews: true, purchases: true },
        },
      },
      orderBy,
    });

    return NextResponse.json({ success: true, patterns });
  } catch (error) {
    console.error("GET /api/patterns error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در دریافت فهرست الگوها" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "برای ثبت و انتشار الگو ابتدا وارد حساب کاربری شوید." },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: "حساب کاربری یافت نشد." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = createPatternSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors[0]?.message || "داده‌های ارسالی نامعتبر است.",
          issues: parsed.error.errors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const uniqueSlug = await generateUniqueSlug(data.slug, data.title);

    const defaultFabricReq = {
      recommendedFabrics: ["کرپ باربی", "لینن طبیعی"],
      bolt150cmLengthMeters: 2.0,
      bolt110cmLengthMeters: 3.1,
    };

    const pattern = await prisma.$transaction(async (tx) => {
      // Automatically upgrade USER -> CREATOR so OTP graduates can publish without friction
      if (user.role === "USER") {
        await tx.user.update({
          where: { id: user.id },
          data: { role: "CREATOR" },
        });
      }

      return tx.patternProduct.create({
        data: {
          creatorId: user.id,
          title: data.title,
          slug: uniqueSlug,
          description: data.description || `الگوی تخصصی ${data.title}`,
          category: data.category,
          baseBlock: (data.baseBlock as BlockType | null | undefined) ?? BlockType.BODICE,
          draftingMethod: data.draftingMethod as DraftingMethod,
          fitType: data.fitType as FitType,
          difficulty: data.difficulty as Difficulty,
          price: data.price,
          coverImage: data.coverImage,
          galleryImages: data.galleryImages,
          technicalFlatFront: data.technicalFlatFront || DEFAULT_FLAT_FRONT,
          technicalFlatBack: data.technicalFlatBack || DEFAULT_FLAT_BACK,
          fabricRequirements: (data.fabricRequirements ?? defaultFabricReq) as Prisma.InputJsonValue,
          attachmentType: data.attachmentType,
          parametricConfig: (data.parametricConfig ?? undefined) as Prisma.InputJsonValue | undefined,
          blueprintPdfUrl: data.blueprintPdfUrl || null,
          printEnabled: data.printEnabled,
          printAddonPrice: data.printAddonPrice,
          supportedSizes: data.supportedSizes,
          hasSeamAllowance: data.hasSeamAllowance,
          fileFormats: data.fileFormats,
          a4PdfUrl: data.a4PdfUrl || null,
          a0PdfUrl: data.a0PdfUrl || null,
          dxfFileUrl: data.dxfFileUrl || null,
          previewSheetUrl: data.previewSheetUrl || null,
          isPublished: data.isPublished,
          steps:
            data.steps.length > 0
              ? {
                  create: data.steps.map((s, idx) => ({
                    stepOrder: s.stepOrder ?? idx + 1,
                    title: s.title,
                    description: s.description,
                    illustrationUrl: s.illustrationUrl || null,
                    technicalDetails: (s.technicalDetails ?? {}) as Prisma.InputJsonValue,
                  })),
                }
              : undefined,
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

    return NextResponse.json({ success: true, pattern }, { status: 201 });
  } catch (error) {
    console.error("POST /api/patterns error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در ذخیره الگو." },
      { status: 500 }
    );
  }
}
