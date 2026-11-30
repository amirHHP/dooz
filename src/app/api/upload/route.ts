import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { auth } from "@/lib/auth";
import { uploadFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_PATTERN_BYTES = 50 * 1024 * 1024; // 50MB

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".svg"]);
const PATTERN_EXTENSIONS = new Set([".pdf", ".dxf", ".svg"]);

const ALLOWED_MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".dxf": "application/dxf",
};

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/svg+xml",
]);

const ALLOWED_PATTERN_MIMES = new Set([
  "application/pdf",
  "application/dxf",
  "image/vnd.dxf",
  "application/acad",
  "image/svg+xml",
  "application/octet-stream",
  "text/plain",
  "",
]);

function sanitizeFolder(raw: string | null | undefined, fallback: string): string {
  const clean = (raw || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return clean || fallback;
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "برای بارگذاری فایل ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { success: false, error: "درخواست باید به صورت multipart/form-data ارسال شود." },
        { status: 400 }
      );
    }

    const file = formData.get("file");
    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { success: false, error: "هیچ فایلی انتخاب یا ارسال نشده است." },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name || "").toLowerCase();
    const mime = (file.type || "").toLowerCase();
    const kind = String(formData.get("kind") || "").toLowerCase();

    const isImageExt = IMAGE_EXTENSIONS.has(ext);
    const isPatternExt = PATTERN_EXTENSIONS.has(ext);

    if (!isImageExt && !isPatternExt) {
      return NextResponse.json(
        {
          success: false,
          error: "فرمت فایل مجاز نیست. فرمت‌های مجاز: JPG، PNG، WebP، SVG، PDF و DXF.",
        },
        { status: 400 }
      );
    }

    // Validate MIME compatibility
    if (ext === ".pdf" && mime && mime !== "application/pdf" && mime !== "application/octet-stream") {
      return NextResponse.json(
        { success: false, error: "نوع MIME فایل PDF نامعتبر است." },
        { status: 400 }
      );
    }
    if (ext === ".dxf" && !ALLOWED_PATTERN_MIMES.has(mime)) {
      return NextResponse.json(
        { success: false, error: "نوع MIME فایل DXF نامعتبر است." },
        { status: 400 }
      );
    }
    if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext) && mime && !ALLOWED_IMAGE_MIMES.has(mime)) {
      return NextResponse.json(
        { success: false, error: "تنها تصاویر JPG، PNG، WebP و SVG مجاز هستند." },
        { status: 400 }
      );
    }
    if (ext === ".svg" && mime && mime !== "image/svg+xml" && mime !== "text/plain" && mime !== "application/octet-stream") {
      return NextResponse.json(
        { success: false, error: "نوع MIME فایل SVG نامعتبر است." },
        { status: 400 }
      );
    }

    // Enforce size caps: <=10MB for images (or SVG marked as image), <=50MB for pattern files (PDF/DXF/SVG)
    const isImageUpload =
      [".jpg", ".jpeg", ".png", ".webp"].includes(ext) ||
      (ext === ".svg" && kind === "image");

    const maxBytes = isImageUpload ? MAX_IMAGE_BYTES : MAX_PATTERN_BYTES;
    if (file.size > maxBytes) {
      const limitMb = isImageUpload ? "۱۰" : "۵۰";
      return NextResponse.json(
        { success: false, error: `حجم فایل نباید بیشتر از ${limitMb} مگابایت باشد.` },
        { status: 400 }
      );
    }

    const defaultFolder = isImageUpload ? "images" : "patterns";
    const folder = sanitizeFolder(formData.get("folder")?.toString(), defaultFolder);
    const contentType = ALLOWED_MIME_TYPES[ext] || file.type || "application/octet-stream";

    const result = await uploadFile(file, file.name, { folder, contentType });

    return NextResponse.json({
      success: true,
      url: result.url,
      pathname: result.pathname,
      size: result.size ?? file.size,
      contentType: result.contentType ?? contentType,
    });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در بارگذاری فایل." },
      { status: 500 }
    );
  }
}
