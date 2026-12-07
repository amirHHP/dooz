import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "ابتدا وارد حساب کاربری خود شوید" },
        { status: 401 }
      ),
    };
  }
  if (session.user.role !== "ADMIN") {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "دسترسی غیرمجاز — این بخش مخصوص مدیر سامانه است" },
        { status: 403 }
      ),
    };
  }
  return { session, errorResponse: null };
}
