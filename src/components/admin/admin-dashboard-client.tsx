"use client";

import React, { useState, useMemo } from "react";
import {
  ShieldCheck,
  KeyRound,
  Users,
  Search,
  Eye,
  EyeOff,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  UserX,
  Palette,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { formatJalaliDate, formatToman, toPersianDigits } from "@/lib/format";

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "USER" | "CREATOR" | "ADMIN";
  isActive: boolean;
  walletBalance: number;
  createdAt: string;
  _count: {
    createdPatterns: number;
    purchases: number;
    savedDrafts: number;
    clients: number;
  };
}

export interface AdminUsersStats {
  total: number;
  admins: number;
  creators: number;
  activeCount: number;
}

export interface AdminAiSettingsState {
  hasApiKey: boolean;
  maskedApiKey: string;
  baseUrl: string;
  model: string;
  geminiModel: string;
  hasDbOverride: boolean;
}

interface AdminDashboardClientProps {
  currentAdminId: string;
  initialUsers: AdminUserItem[];
  initialStats: AdminUsersStats;
  initialAiSettings: AdminAiSettingsState;
}

const ROLE_LABELS: Record<AdminUserItem["role"], string> = {
  USER: "خریدار / خیاط",
  CREATOR: "طراح الگو",
  ADMIN: "مدیر سامانه",
};

export function AdminDashboardClient({
  currentAdminId,
  initialUsers,
  initialStats,
  initialAiSettings,
}: AdminDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<"ai" | "users">("users");

  // AI Settings state
  const [aiSettings, setAiSettings] = useState<AdminAiSettingsState>(initialAiSettings);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [baseUrlInput, setBaseUrlInput] = useState(initialAiSettings.baseUrl);
  const [modelInput, setModelInput] = useState(initialAiSettings.model);
  const [geminiModelInput, setGeminiModelInput] = useState(initialAiSettings.geminiModel);
  const [savingAi, setSavingAi] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Users Management state
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [stats, setStats] = useState<AdminUsersStats>(initialStats);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "USER" | "CREATOR" | "ADMIN">("ALL");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [userFeedback, setUserFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [refreshingUsers, setRefreshingUsers] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q))
      );
    });
  }, [users, searchQuery, roleFilter]);

  async function handleSaveAiSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingAi(true);
    setAiFeedback(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          baseUrl: baseUrlInput,
          model: modelInput,
          geminiModel: geminiModelInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiFeedback({ type: "error", text: data.error || "خطا در ذخیره تنظیمات" });
        return;
      }

      setAiSettings({
        hasApiKey: data.hasApiKey,
        maskedApiKey: data.maskedApiKey,
        baseUrl: data.baseUrl,
        model: data.model,
        geminiModel: data.geminiModel,
        hasDbOverride: data.hasDbOverride,
      });
      setApiKeyInput("");
      setAiFeedback({ type: "success", text: data.message || "تنظیمات با موفقیت ذخیره شد" });
    } catch {
      setAiFeedback({ type: "error", text: "خطا در ارتباط با سرور" });
    } finally {
      setSavingAi(false);
    }
  }

  async function handleClearApiKey() {
    setSavingAi(true);
    setAiFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearApiKey: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiFeedback({ type: "error", text: data.error || "خطا در حذف کلید" });
        return;
      }
      setAiSettings({
        hasApiKey: data.hasApiKey,
        maskedApiKey: data.maskedApiKey,
        baseUrl: data.baseUrl,
        model: data.model,
        geminiModel: data.geminiModel,
        hasDbOverride: data.hasDbOverride,
      });
      setApiKeyInput("");
      setAiFeedback({
        type: "success",
        text: "کلید ذخیره‌شده در پایگاه داده حذف شد (در صورت وجود از متغیر محیطی استفاده می‌شود)",
      });
    } catch {
      setAiFeedback({ type: "error", text: "خطا در ارتباط با سرور" });
    } finally {
      setSavingAi(false);
    }
  }

  async function refreshUsers() {
    setRefreshingUsers(true);
    setUserFeedback(null);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users);
        setStats(data.stats);
      }
    } catch {
      setUserFeedback({ type: "error", text: "خطا در بارگذاری فهرست کاربران" });
    } finally {
      setRefreshingUsers(false);
    }
  }

  function recomputeStats(nextUsers: AdminUserItem[]) {
    setStats({
      total: nextUsers.length,
      admins: nextUsers.filter((u) => u.role === "ADMIN").length,
      creators: nextUsers.filter((u) => u.role === "CREATOR").length,
      activeCount: nextUsers.filter((u) => u.isActive).length,
    });
  }

  async function handleUpdateUser(
    userId: string,
    patch: { role?: AdminUserItem["role"]; isActive?: boolean }
  ) {
    setBusyUserId(userId);
    setUserFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserFeedback({ type: "error", text: data.error || "خطا در به‌روزرسانی کاربر" });
        return;
      }

      const nextUsers = users.map((u) => (u.id === userId ? data.user : u));
      setUsers(nextUsers);
      recomputeStats(nextUsers);
      setUserFeedback({ type: "success", text: data.message || "تغییرات کاربر ذخیره شد" });
    } catch {
      setUserFeedback({ type: "error", text: "خطا در ارتباط با سرور" });
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleDeleteUser(userId: string) {
    setBusyUserId(userId);
    setUserFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setUserFeedback({ type: "error", text: data.error || "خطا در حذف کاربر" });
        return;
      }

      const nextUsers = users.filter((u) => u.id !== userId);
      setUsers(nextUsers);
      recomputeStats(nextUsers);
      setConfirmDeleteId(null);
      setUserFeedback({ type: "success", text: data.message || "کاربر با موفقیت حذف شد" });
    } catch {
      setUserFeedback({ type: "error", text: "خطا در ارتباط با سرور" });
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-foreground">پنل مدیریت سامانه دوز</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              پیکربندی کلید هوش مصنوعی و مدیریت دسترسی کاربران عضو شده
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex rounded-2xl bg-muted p-1 border self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "users"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>مدیریت کاربران</span>
            <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px]">
              {toPersianDigits(stats.total)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ai")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "ai"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <KeyRound className="h-4 w-4" />
            <span>تنظیمات کلید AI</span>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border bg-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">کل کاربران</p>
            <p className="text-2xl font-black text-foreground mt-1">
              {toPersianDigits(stats.total)}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">کاربران فعال</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {toPersianDigits(stats.activeCount)}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <UserCheck className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">طراحان الگو</p>
            <p className="text-2xl font-black text-teal-600 dark:text-teal-400 mt-1">
              {toPersianDigits(stats.creators)}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
            <Palette className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">وضعیت هوش مصنوعی</p>
            <p className="text-sm font-black mt-1.5">
              {aiSettings.hasApiKey ? (
                <span className="text-emerald-600 dark:text-emerald-400">کلید متصل است</span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">حالت جایگزین</span>
              )}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* TAB 1: AI KEY SETTINGS */}
      {activeTab === "ai" && (
        <section className="rounded-2xl border bg-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
            <div>
              <h2 className="text-lg font-black text-foreground flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                <span>تنظیمات کلید و سرویس هوش مصنوعی (AI)</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                تنظیمات ذخیره‌شده در این بخش جایگزین مقادیر فایل محیطی (.env) می‌شوند و بلافاصله در تحلیل تصویر لباس اعمال خواهند شد.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full border ${
                  aiSettings.hasApiKey
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                }`}
              >
                {aiSettings.hasApiKey ? "کلید فعال" : "بدون کلید (حالت آفلاین)"}
              </span>
            </div>
          </div>

          {aiFeedback && (
            <div
              className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-xs font-bold ${
                aiFeedback.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-300"
              }`}
            >
              {aiFeedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{aiFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveAiSettings} className="space-y-4">
            {/* Current key status */}
            <div className="rounded-xl bg-muted/50 border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs">
                <span className="text-muted-foreground">کلید فعلی: </span>
                <span className="font-mono font-bold text-foreground" dir="ltr">
                  {aiSettings.hasApiKey ? aiSettings.maskedApiKey : "تنظیم نشده"}
                </span>
              </div>
              {aiSettings.hasDbOverride && (
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  disabled={savingAi}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 self-start sm:self-auto"
                >
                  حذف کلید ذخیره‌شده در دیتابیس
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* New API Key */}
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="ai-api-key" className="block text-xs font-bold text-foreground">
                  کلید API جدید (برای تغییر کلید وارد کنید)
                </label>
                <div className="relative">
                  <input
                    id="ai-api-key"
                    type={showApiKey ? "text" : "password"}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="AIza... یا sk-or-v1-..."
                    dir="ltr"
                    autoComplete="off"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 pl-10 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    aria-label={showApiKey ? "مخفی کردن کلید" : "نمایش کلید"}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                  >
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  اگر قصد تغییر کلید را ندارید و فقط می‌خواهید مدل یا آدرس سرور را عوض کنید، این فیلد را خالی بگذارید.
                </p>
              </div>

              {/* Base URL */}
              <div className="space-y-1.5">
                <label htmlFor="ai-base-url" className="block text-xs font-bold text-foreground">
                  آدرس سرور سازگار با OpenAI (اختیاری)
                </label>
                <input
                  id="ai-base-url"
                  type="text"
                  value={baseUrlInput}
                  onChange={(e) => setBaseUrlInput(e.target.value)}
                  placeholder="خالی = Google Gemini مستقیم (مثلاً https://openrouter.ai/api/v1)"
                  dir="ltr"
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              {/* OpenAI-compatible Model */}
              <div className="space-y-1.5">
                <label htmlFor="ai-model" className="block text-xs font-bold text-foreground">
                  نام مدل (برای سرور OpenAI / OpenRouter)
                </label>
                <input
                  id="ai-model"
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  placeholder="deepseek/deepseek-v4.1-flash-1017-free"
                  dir="ltr"
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              {/* Gemini Model */}
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="gemini-model" className="block text-xs font-bold text-foreground">
                  نام مدل Gemini (وقتی آدرس سرور خالی است)
                </label>
                <input
                  id="gemini-model"
                  type="text"
                  value={geminiModelInput}
                  onChange={(e) => setGeminiModelInput(e.target.value)}
                  placeholder="gemini-2.5-flash"
                  dir="ltr"
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingAi}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                <Save className="h-4 w-4" />
                <span>{savingAi ? "در حال ذخیره..." : "ذخیره تنظیمات هوش مصنوعی"}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 2: USERS MANAGEMENT */}
      {activeTab === "users" && (
        <section className="rounded-2xl border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو بر اساس نام، ایمیل یا موبایل..."
                className="w-full rounded-xl border bg-background pr-9 pl-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "USER", "CREATOR", "ADMIN"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    roleFilter === r
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {r === "ALL" ? "همه" : ROLE_LABELS[r]}
                </button>
              ))}
              <button
                type="button"
                onClick={refreshUsers}
                disabled={refreshingUsers}
                aria-label="بروزرسانی لیست کاربران"
                className="p-2 rounded-xl border bg-background text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${refreshingUsers ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {userFeedback && (
            <div
              className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-xs font-bold ${
                userFeedback.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-300"
              }`}
            >
              {userFeedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{userFeedback.text}</span>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-right text-xs">
              <thead className="bg-muted/60 text-muted-foreground border-b">
                <tr>
                  <th className="py-3 px-4 font-bold">کاربر</th>
                  <th className="py-3 px-4 font-bold">نقش</th>
                  <th className="py-3 px-4 font-bold">وضعیت</th>
                  <th className="py-3 px-4 font-bold">کیف پول</th>
                  <th className="py-3 px-4 font-bold">فعالیت</th>
                  <th className="py-3 px-4 font-bold">تاریخ عضویت</th>
                  <th className="py-3 px-4 font-bold text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-muted-foreground">
                      کاربری با این مشخصات یافت نشد.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const isSelf = user.id === currentAdminId;
                    const isBusy = busyUserId === user.id;

                    return (
                      <tr key={user.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-foreground flex items-center gap-1.5">
                            <span>{user.name}</span>
                            {isSelf && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                شما
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono mt-0.5" dir="ltr">
                            {user.email}
                          </div>
                          {user.phone && (
                            <div className="text-[11px] text-muted-foreground font-mono" dir="ltr">
                              {user.phone}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <select
                            aria-label={`نقش ${user.name}`}
                            value={user.role}
                            disabled={isBusy || isSelf}
                            onChange={(e) =>
                              handleUpdateUser(user.id, {
                                role: e.target.value as AdminUserItem["role"],
                              })
                            }
                            className="rounded-lg border bg-background px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                          >
                            <option value="USER">خریدار / خیاط</option>
                            <option value="CREATOR">طراح الگو</option>
                            <option value="ADMIN">مدیر سامانه</option>
                          </select>
                        </td>

                        <td className="py-3 px-4">
                          <button
                            type="button"
                            disabled={isBusy || isSelf}
                            onClick={() =>
                              handleUpdateUser(user.id, { isActive: !user.isActive })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors disabled:opacity-60 ${
                              user.isActive
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 hover:bg-emerald-500/20"
                                : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20 hover:bg-rose-500/20"
                            }`}
                          >
                            {user.isActive ? (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                <span>فعال</span>
                              </>
                            ) : (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                <span>غیرفعال</span>
                              </>
                            )}
                          </button>
                        </td>

                        <td className="py-3 px-4 font-medium whitespace-nowrap">
                          {formatToman(user.walletBalance)}
                        </td>

                        <td className="py-3 px-4 text-[11px] text-muted-foreground whitespace-nowrap">
                          <div>الگو: {toPersianDigits(user._count.createdPatterns)}</div>
                          <div>خرید: {toPersianDigits(user._count.purchases)}</div>
                        </td>

                        <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                          {formatJalaliDate(user.createdAt)}
                        </td>

                        <td className="py-3 px-4 text-left whitespace-nowrap">
                          {isSelf ? (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          ) : confirmDeleteId === user.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteUser(user.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 disabled:opacity-50"
                              >
                                تایید حذف
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg border text-[11px] font-semibold hover:bg-muted"
                              >
                                انصراف
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(user.id)}
                              aria-label={`حذف ${user.name}`}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
