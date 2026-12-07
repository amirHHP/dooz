import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getAiConfig, maskApiKey } from "@/lib/ai-config";
import {
  AdminDashboardClient,
  AdminUserItem,
} from "@/components/admin/admin-dashboard-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "پنل مدیریت | دوز (Dooz)",
  description: "تنظیمات کلید هوش مصنوعی و مدیریت کاربران سامانه دوز",
};

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin");
  }

  if (session.user.role !== "ADMIN") {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-black text-foreground">عدم دسترسی به پنل مدیریت</h1>
        <p className="text-sm text-muted-foreground">
          این صفحه فقط برای مدیران سامانه (ADMIN) قابل دسترس است.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
        >
          <ArrowRight className="h-4 w-4" />
          <span>بازگشت به صفحه اصلی</span>
        </Link>
      </div>
    );
  }

  const [usersRaw, aiConfig] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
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
    }),
    getAiConfig(),
  ]);

  const initialUsers: AdminUserItem[] = usersRaw.map((u) => ({
    ...u,
    createdAt: u.createdAt.toISOString(),
  }));

  const initialStats = {
    total: initialUsers.length,
    admins: initialUsers.filter((u) => u.role === "ADMIN").length,
    creators: initialUsers.filter((u) => u.role === "CREATOR").length,
    activeCount: initialUsers.filter((u) => u.isActive).length,
  };

  return (
    <AdminDashboardClient
      currentAdminId={session.user.id}
      initialUsers={initialUsers}
      initialStats={initialStats}
      initialAiSettings={{
        hasApiKey: Boolean(aiConfig.apiKey),
        maskedApiKey: maskApiKey(aiConfig.apiKey),
        baseUrl: aiConfig.baseUrl,
        model: aiConfig.model,
        geminiModel: aiConfig.geminiModel,
        hasDbOverride: aiConfig.hasDbOverride,
      }}
    />
  );
}
