import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "").trim();
  const roleParam = (searchParams.get("role") || "ALL").toUpperCase();

  const where: {
    role?: Role;
    OR?: Array<Record<string, unknown>>;
  } = {};

  if (roleParam === "USER" || roleParam === "CREATOR" || roleParam === "ADMIN") {
    where.role = roleParam;
  }

  if (query.length > 0) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
      { phone: { contains: query, mode: "insensitive" } },
    ];
  }

  const [users, total, admins, creators, activeCount] = await Promise.all([
    prisma.user.findMany({
      where,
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
    prisma.user.count(),
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.user.count({ where: { role: "CREATOR" } }),
    prisma.user.count({ where: { isActive: true } }),
  ]);

  return NextResponse.json({
    users,
    stats: {
      total,
      admins,
      creators,
      activeCount,
    },
  });
}
