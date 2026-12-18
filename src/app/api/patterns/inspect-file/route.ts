import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getFile } from "@/lib/storage";
import { parseDxfPattern, inspectPdfBuffer } from "@/lib/drafting";

export const dynamic = "force-dynamic";

const MAX_INSPECT_BYTES = 50 * 1024 * 1024;
const MAX_RETURNED_ENTITIES = 2500;

async function loadLocalOrRemoteBuffer(rawUrl: string): Promise<Buffer | null> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/uploads/")) {
    const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
    const rel = trimmed.replace(/^\/uploads\//, "");
    const resolved = path.resolve(uploadsDir, rel);
    if (!resolved.startsWith(uploadsDir + path.sep)) {
      return null;
    }
    return getFile(trimmed);
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    const publicDir = path.resolve(process.cwd(), "public");
    const resolved = path.resolve(publicDir, trimmed.replace(/^\/+/, ""));
    if (!resolved.startsWith(publicDir + path.sep)) {
      return null;
    }
    try {
      return await fs.readFile(resolved);
    } catch {
      return null;
    }
  }

  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(trimmed, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      if (arr.byteLength > MAX_INSPECT_BYTES) return null;
      return Buffer.from(arr);
    } catch {
      return null;
    }
  }

  return null;
}

function buildFileResponse(ext: string, buffer: Buffer) {
  if (ext === ".dxf") {
    const parsed = parseDxfPattern(buffer.toString("utf-8"));
    const truncated = parsed.entities.length > MAX_RETURNED_ENTITIES;
    return NextResponse.json({
      success: true,
      kind: "DXF",
      dxf: {
        ...parsed,
        entities: truncated
          ? parsed.entities.slice(0, MAX_RETURNED_ENTITIES)
          : parsed.entities,
        entitiesTruncated: truncated,
      },
    });
  }

  if (ext === ".pdf") {
    const pdf = inspectPdfBuffer(buffer);
    return NextResponse.json({
      success: true,
      kind: "PDF",
      pdf,
    });
  }

  return NextResponse.json(
    { success: false, error: "تنها فایل‌های DXF و PDF قابل آنالیز هستند." },
    { status: 400 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "برای بررسی فایل الگو ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const contentType = (req.headers.get("content-type") || "").toLowerCase();

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData().catch(() => null);
      const file = formData?.get("file");
      if (!file || !(file instanceof File) || file.size === 0) {
        return NextResponse.json(
          { success: false, error: "فایلی برای بررسی ارسال نشده است." },
          { status: 400 }
        );
      }
      if (file.size > MAX_INSPECT_BYTES) {
        return NextResponse.json(
          { success: false, error: "حجم فایل بیش از ۵۰ مگابایت است." },
          { status: 400 }
        );
      }
      const ext = path.extname(file.name || "").toLowerCase();
      const buffer = Buffer.from(await file.arrayBuffer());
      return buildFileResponse(ext, buffer);
    }

    const body = await req.json().catch(() => ({}));
    const rawUrl = typeof body?.url === "string" ? body.url : "";
    if (!rawUrl.trim()) {
      return NextResponse.json(
        { success: false, error: "آدرس فایل برای بررسی مشخص نشده است." },
        { status: 400 }
      );
    }

    const cleanPath = rawUrl.split("?")[0];
    const ext = path.extname(cleanPath).toLowerCase();
    if (ext !== ".dxf" && ext !== ".pdf") {
      return NextResponse.json(
        { success: false, error: "فرمت فایل باید DXF یا PDF باشد." },
        { status: 400 }
      );
    }

    const buffer = await loadLocalOrRemoteBuffer(rawUrl);
    if (!buffer || buffer.length === 0) {
      return NextResponse.json(
        { success: false, error: "فایل مورد نظر در فضای ذخیره‌سازی یافت نشد." },
        { status: 404 }
      );
    }

    return buildFileResponse(ext, buffer);
  } catch (error) {
    console.error("POST /api/patterns/inspect-file error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در تحلیل فایل الگو." },
      { status: 500 }
    );
  }
}
