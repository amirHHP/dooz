import { prisma } from "@/lib/db";

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  geminiModel: string;
  hasDbOverride: boolean;
}

const AI_SETTING_KEYS = ["AI_API_KEY", "AI_BASE_URL", "AI_MODEL", "GEMINI_MODEL"] as const;

/**
 * Loads AI provider configuration from SystemSetting (DB) with fallback to env vars.
 */
export async function getAiConfig(): Promise<AiConfig> {
  const dbMap = new Map<string, string>();
  try {
    const rows = await prisma.systemSetting.findMany({
      where: { key: { in: [...AI_SETTING_KEYS] } },
    });
    for (const row of rows) {
      dbMap.set(row.key, row.value);
    }
  } catch (err) {
    console.warn("[Dooz AI] Could not read SystemSetting from DB, using env fallback:", err);
  }

  const dbApiKey = dbMap.get("AI_API_KEY")?.trim();
  const dbBaseUrl = dbMap.get("AI_BASE_URL")?.trim();
  const dbModel = dbMap.get("AI_MODEL")?.trim();
  const dbGeminiModel = dbMap.get("GEMINI_MODEL")?.trim();

  return {
    apiKey: dbApiKey || process.env.AI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim() || "",
    baseUrl: dbBaseUrl ?? process.env.AI_BASE_URL?.trim() ?? "",
    model: dbModel || process.env.AI_MODEL?.trim() || "deepseek/deepseek-v4.1-flash-1017-free",
    geminiModel: dbGeminiModel || process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen",
    hasDbOverride: Boolean(dbApiKey || dbBaseUrl || dbModel || dbGeminiModel),
  };
}

/**
 * Masks an API key for safe display in the admin UI (e.g. "sk-or-••••••••1234").
 */
export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 6)}••••••••${trimmed.slice(-4)}`;
}
