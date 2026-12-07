import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { getAiConfig, maskApiKey } from "@/lib/ai-config";

const UpdateAiSettingsSchema = z.object({
  apiKey: z.string().max(500).optional(),
  clearApiKey: z.boolean().optional(),
  baseUrl: z.string().max(500).optional(),
  model: z.string().max(200).optional(),
  geminiModel: z.string().max(200).optional(),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const config = await getAiConfig();
  return NextResponse.json({
    hasApiKey: Boolean(config.apiKey),
    maskedApiKey: maskApiKey(config.apiKey),
    baseUrl: config.baseUrl,
    model: config.model,
    geminiModel: config.geminiModel,
    hasDbOverride: config.hasDbOverride,
  });
}

export async function PUT(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const raw = await req.json().catch(() => null);
    const parsed = UpdateAiSettingsSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "مقادیر ارسالی نامعتبر است" },
        { status: 400 }
      );
    }

    const { apiKey, clearApiKey, baseUrl, model, geminiModel } = parsed.data;

    if (clearApiKey) {
      await prisma.systemSetting.deleteMany({ where: { key: "AI_API_KEY" } });
    } else if (apiKey !== undefined && apiKey.trim().length > 0) {
      await prisma.systemSetting.upsert({
        where: { key: "AI_API_KEY" },
        update: { value: apiKey.trim() },
        create: { key: "AI_API_KEY", value: apiKey.trim() },
      });
    }

    const optionalFields: Array<[string, string | undefined]> = [
      ["AI_BASE_URL", baseUrl],
      ["AI_MODEL", model],
      ["GEMINI_MODEL", geminiModel],
    ];

    for (const [key, val] of optionalFields) {
      if (val === undefined) continue;
      const trimmed = val.trim();
      if (trimmed.length === 0) {
        await prisma.systemSetting.deleteMany({ where: { key } });
      } else {
        await prisma.systemSetting.upsert({
          where: { key },
          update: { value: trimmed },
          create: { key, value: trimmed },
        });
      }
    }

    const updated = await getAiConfig();
    return NextResponse.json({
      success: true,
      message: "تنظیمات هوش مصنوعی با موفقیت ذخیره شد",
      hasApiKey: Boolean(updated.apiKey),
      maskedApiKey: maskApiKey(updated.apiKey),
      baseUrl: updated.baseUrl,
      model: updated.model,
      geminiModel: updated.geminiModel,
      hasDbOverride: updated.hasDbOverride,
    });
  } catch (err) {
    console.error("PUT /api/admin/settings error:", err);
    return NextResponse.json(
      { error: "خطا در ذخیره تنظیمات هوش مصنوعی" },
      { status: 500 }
    );
  }
}
