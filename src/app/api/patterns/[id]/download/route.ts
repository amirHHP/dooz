import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getFile } from "@/lib/storage";
import {
  draftPattern,
  parseDxfPattern,
  extractDxfSizeAsDraftResult,
  extractSizeToken,
  sanitizeModifications,
  exportA4TiledPdf,
  exportA0PlotterPdf,
  generatePatternSvg,
  generateAAMADxf,
} from "@/lib/drafting";
import { SEEDED_PATTERNS } from "@/types/marketplace";
import type {
  BlockType,
  DraftingMethod,
  FitPreference,
  ParametricInput,
  PostureAdjustments,
} from "@/types/drafting";

export const dynamic = "force-dynamic";

type DownloadFormat = "A4_PDF" | "A0_PDF" | "SVG" | "DXF";

interface DownloadablePattern {
  id: string;
  slug: string;
  creatorId: string;
  price: number;
  baseBlock?: string | null;
  draftingMethod?: string | null;
  fitType?: string | null;
  hasSeamAllowance?: boolean | null;
  attachmentType?: string | null;
  parametricConfig?: unknown;
  blueprintPdfUrl?: string | null;
  a4PdfUrl?: string | null;
  a0PdfUrl?: string | null;
  dxfFileUrl?: string | null;
  previewSheetUrl?: string | null;
}

const FORMAT_META: Record<
  DownloadFormat,
  { contentType: string; extension: string }
> = {
  A4_PDF: { contentType: "application/pdf", extension: "a4.pdf" },
  A0_PDF: { contentType: "application/pdf", extension: "a0.pdf" },
  SVG: { contentType: "image/svg+xml; charset=utf-8", extension: "svg" },
  DXF: { contentType: "application/dxf; charset=utf-8", extension: "dxf" },
};

const BASE_MEASUREMENTS: Record<string, number> = {
  bust: 88.0,
  waist: 70.0,
  hip: 94.0,
  hipDepth: 20.0,
  skirtLength: 65.0,
  backLength: 41.0,
  frontLength: 43.5,
  acrossBack: 34.5,
  acrossFront: 32.0,
  neck: 36.0,
  shoulder: 12.5,
  bustHeight: 26.5,
  bustSpan: 18.5,
  sleeveLength: 58.0,
  armCirc: 27.5,
  wristCirc: 16.0,
  trouserLength: 102.0,
  crotchDepth: 26.0,
  kneeWidth: 22.0,
  hemWidth: 20.0,
};

async function tryLoadUploadedFile(url: string | null | undefined): Promise<Buffer | null> {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();

  // 1. Local storage under /uploads/
  if (trimmed.startsWith("/uploads/")) {
    return getFile(trimmed);
  }

  // 2. Local static file under public/
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    const publicDir = path.join(process.cwd(), "public");
    const resolved = path.resolve(publicDir, trimmed.replace(/^\/+/, ""));
    if (resolved.startsWith(publicDir + path.sep)) {
      try {
        return await fs.readFile(resolved);
      } catch {
        return null;
      }
    }
    return null;
  }

  // 3. Remote HTTP/HTTPS URL (e.g. Vercel Blob)
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(trimmed, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return Buffer.from(arr);
    } catch {
      return null;
    }
  }

  return null;
}

function buildMeasurementsForPattern(
  parametricConfig: unknown,
  sizeParam: string | null
): Record<string, number> {
  const result = { ...BASE_MEASUREMENTS };
  const cfg = (parametricConfig && typeof parametricConfig === "object"
    ? parametricConfig
    : {}) as Record<string, unknown>;

  if (cfg.measurements && typeof cfg.measurements === "object") {
    for (const [k, v] of Object.entries(cfg.measurements as Record<string, unknown>)) {
      const num = Number(v);
      if (Number.isFinite(num) && num > 0) {
        result[k] = num;
      }
    }
  }

  // Grade bust/waist/hip proportionally when a standard EU size (34-52) is requested
  if (sizeParam) {
    const sizeNum = Number(sizeParam);
    if (Number.isFinite(sizeNum) && sizeNum >= 34 && sizeNum <= 54) {
      const deltaCm = (sizeNum - 38) * 2;
      result.bust = Math.max(70, result.bust + deltaCm);
      result.waist = Math.max(54, result.waist + deltaCm);
      result.hip = Math.max(76, result.hip + deltaCm);
    }
  }

  return result;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const rawFormat = (searchParams.get("format") || "A4_PDF").toUpperCase();
    const sizeParam = searchParams.get("size");

    if (!["A4_PDF", "A0_PDF", "SVG", "DXF"].includes(rawFormat)) {
      return NextResponse.json(
        { success: false, error: "فرمت دانلود نامعتبر است. فرمت‌های مجاز: A4_PDF، A0_PDF، SVG، DXF" },
        { status: 400 }
      );
    }

    const format = rawFormat as DownloadFormat;

    let pattern: DownloadablePattern | null = null;
    let isFromSeedFallback = false;

    try {
      pattern = await prisma.patternProduct.findFirst({
        where: { OR: [{ id }, { slug: id }] },
      });
    } catch (dbErr) {
      console.warn(
        "GET /api/patterns/[id]/download DB lookup failed, falling back to SEEDED_PATTERNS:",
        dbErr
      );
    }

    if (!pattern) {
      const seeded = SEEDED_PATTERNS.find((p) => p.id === id || p.slug === id);
      if (seeded) {
        pattern = seeded;
        isFromSeedFallback = true;
      }
    }

    if (!pattern) {
      return NextResponse.json(
        { success: false, error: "الگوی مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    // Access check: free pattern OR creator/admin OR completed purchase
    const isFree = pattern.price === 0;
    if (!isFree) {
      let session = null;
      try {
        session = await auth();
      } catch (authErr) {
        console.warn("GET /api/patterns/[id]/download auth check failed:", authErr);
      }
      if (!session?.user?.id) {
        return NextResponse.json(
          { success: false, error: "برای دانلود این الگو ابتدا وارد حساب کاربری خود شوید." },
          { status: 401 }
        );
      }

      const isOwnerOrAdmin =
        pattern.creatorId === session.user.id || session.user.role === "ADMIN";

      if (!isOwnerOrAdmin) {
        let hasCompletedPurchase = false;
        if (!isFromSeedFallback) {
          try {
            const purchase = await prisma.purchase.findFirst({
              where: {
                userId: session.user.id,
                patternId: pattern.id,
                status: "COMPLETED",
              },
              select: { id: true },
            });
            hasCompletedPurchase = Boolean(purchase);
          } catch (purchaseErr) {
            console.warn(
              "GET /api/patterns/[id]/download purchase check failed while DB unreachable:",
              purchaseErr
            );
          }
        }

        if (!hasCompletedPurchase) {
          return NextResponse.json(
            { success: false, error: "شما مجوز دانلود این الگو را ندارید. لطفاً ابتدا الگو را خریداری کنید." },
            { status: 403 }
          );
        }
      }
    }

    const meta = FORMAT_META[format];
    const cleanSizeToken = sizeParam
      ? extractSizeToken(sizeParam) || sizeParam.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "")
      : null;
    const filename = cleanSizeToken
      ? `${pattern.slug}-size-${cleanSizeToken}-${meta.extension}`
      : `${pattern.slug}-${meta.extension}`;

    // 1. Check uploaded multi-size DXF (for per-size extraction & auto A4/A0/SVG compilation)
    let parsedDxf: ReturnType<typeof parseDxfPattern> | null = null;
    let rawDxfBuffer: Buffer | null = null;
    let dxfMatchesRequestedSize = false;

    if (pattern.dxfFileUrl) {
      rawDxfBuffer = await tryLoadUploadedFile(pattern.dxfFileUrl);
      if (rawDxfBuffer && rawDxfBuffer.length > 0) {
        try {
          const candidate = parseDxfPattern(rawDxfBuffer.toString("utf-8"));
          if (candidate.valid) {
            parsedDxf = candidate;
            if (cleanSizeToken && candidate.detectedSizes.includes(cleanSizeToken)) {
              dxfMatchesRequestedSize = true;
            }
          }
        } catch (dxfErr) {
          console.warn("GET /api/patterns/[id]/download DXF parse warning:", dxfErr);
        }
      }
    }

    // 2. Serve raw uploaded file when appropriate
    let uploadedUrl: string | null | undefined = null;
    if (format === "A4_PDF") {
      uploadedUrl = pattern.a4PdfUrl || (pattern.attachmentType === "BLUEPRINT_PDF" ? pattern.blueprintPdfUrl : null);
    } else if (format === "A0_PDF") {
      uploadedUrl = pattern.a0PdfUrl;
    } else if (format === "DXF") {
      uploadedUrl = pattern.dxfFileUrl;
    } else if (format === "SVG") {
      uploadedUrl = pattern.previewSheetUrl;
    }

    const shouldExtractSpecificSizeFromDxf = Boolean(
      parsedDxf &&
        dxfMatchesRequestedSize &&
        parsedDxf.detectedSizes.length > 1
    );

    if (format === "DXF" && rawDxfBuffer && !shouldExtractSpecificSizeFromDxf) {
      return new NextResponse(new Uint8Array(rawDxfBuffer), {
        status: 200,
        headers: {
          "Content-Type": meta.contentType,
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (uploadedUrl && format !== "DXF" && !shouldExtractSpecificSizeFromDxf) {
      const uploadedBuffer = await tryLoadUploadedFile(uploadedUrl);
      if (uploadedBuffer && uploadedBuffer.length > 0) {
        return new NextResponse(new Uint8Array(uploadedBuffer), {
          status: 200,
          headers: {
            "Content-Type": meta.contentType,
            "Content-Disposition": `attachment; filename="${filename}"`,
            "Cache-Control": "no-store",
          },
        });
      }
    }

    // 3. Compile A4/A0/SVG/DXF from uploaded DXF (handles single-size extraction & auto conversion)
    if (parsedDxf) {
      const extracted = extractDxfSizeAsDraftResult(
        parsedDxf,
        dxfMatchesRequestedSize ? cleanSizeToken : sizeParam,
        {
          blockType: pattern.baseBlock || undefined,
          method: pattern.draftingMethod || undefined,
          fitPreference: pattern.fitType || undefined,
          seamAllowanceCm: pattern.hasSeamAllowance ? 1.5 : 0,
        }
      );

      let outputBody: Uint8Array | string;
      if (format === "A4_PDF") {
        outputBody = await exportA4TiledPdf(extracted);
      } else if (format === "A0_PDF") {
        outputBody = await exportA0PlotterPdf(extracted);
      } else if (format === "SVG") {
        outputBody = generatePatternSvg(extracted);
      } else {
        outputBody = generateAAMADxf(extracted);
      }

      const responsePayload =
        typeof outputBody === "string" ? outputBody : new Uint8Array(outputBody);

      return new NextResponse(responsePayload, {
        status: 200,
        headers: {
          "Content-Type": meta.contentType,
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
          "X-Dooz-Source": "UPLOADED_DXF",
        },
      });
    }

    // 2. Otherwise generate 1:1 file parametrically via draftPattern
    const cfg = (pattern.parametricConfig && typeof pattern.parametricConfig === "object"
      ? pattern.parametricConfig
      : {}) as Record<string, unknown>;

    const validBlocks: BlockType[] = ["SKIRT", "BODICE", "SLEEVE", "TROUSER"];
    const validMethods: DraftingMethod[] = ["MULLER", "METRIC", "GRLAWEIN"];
    const validFits: FitPreference[] = ["TIGHT", "CLASSIC", "LOOSE"];

    const rawBlock = String(pattern.baseBlock || cfg.baseBlock || "BODICE").toUpperCase();
    const blockType: BlockType = validBlocks.includes(rawBlock as BlockType)
      ? (rawBlock as BlockType)
      : "BODICE";

    const rawMethod = String(pattern.draftingMethod || cfg.method || "MULLER").toUpperCase();
    const method: DraftingMethod = validMethods.includes(rawMethod as DraftingMethod)
      ? (rawMethod as DraftingMethod)
      : "MULLER";

    const rawFit = String(pattern.fitType || "CLASSIC").toUpperCase();
    const fitPreference: FitPreference = validFits.includes(rawFit as FitPreference)
      ? (rawFit as FitPreference)
      : "CLASSIC";

    const measurements = buildMeasurementsForPattern(pattern.parametricConfig, sizeParam);
    const postureAdjustments =
      cfg.postureAdjustments && typeof cfg.postureAdjustments === "object"
        ? (cfg.postureAdjustments as PostureAdjustments)
        : undefined;

    const savedSeam = Number(cfg.seamAllowanceCm);
    const seamAllowanceCm =
      Number.isFinite(savedSeam) && savedSeam >= 0 && savedSeam <= 3
        ? savedSeam
        : pattern.hasSeamAllowance
        ? 1.5
        : 0;
    const modifications = sanitizeModifications(cfg.modifications);

    const draftInput: ParametricInput = {
      blockType,
      method,
      measurements,
      fitPreference,
      postureAdjustments,
      seamAllowanceCm,
      separatePieces: true,
      modifications,
    };

    const drafted = draftPattern(draftInput);

    let outputBody: Uint8Array | string;
    if (format === "A4_PDF") {
      outputBody = await drafted.exportA4Pdf();
    } else if (format === "A0_PDF") {
      outputBody = await drafted.exportA0Pdf();
    } else if (format === "SVG") {
      outputBody = drafted.exportSvg();
    } else {
      outputBody = drafted.exportDxf();
    }

    const responsePayload =
      typeof outputBody === "string" ? outputBody : new Uint8Array(outputBody);

    return new NextResponse(responsePayload, {
      status: 200,
      headers: {
        "Content-Type": meta.contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/patterns/[id]/download error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در تولید فایل الگو." },
      { status: 500 }
    );
  }
}
