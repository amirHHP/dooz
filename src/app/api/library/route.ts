import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { fetchUserLibrary } from "@/lib/library";

export const dynamic = "force-dynamic";

async function getAuthenticatedUserId(): Promise<string | null> {
  try {
    const session = await auth();
    return session?.user?.id ?? null;
  } catch (error) {
    console.warn("GET /api/library auth check failed:", error);
    return null;
  }
}

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "برای مشاهده کتابخانه الگوها ابتدا وارد شوید." },
        { status: 401 }
      );
    }

    const result = await fetchUserLibrary(userId);
    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error, retryable: result.retryable },
        { status: result.status }
      );
    }

    return NextResponse.json({
      success: true,
      purchases: result.purchases,
      printOrders: result.printOrders,
      customRequests: result.customRequests,
      ...(result.partial ? { partial: true, warnings: result.warnings } : {}),
    });
  } catch (error) {
    console.error("GET /api/library error:", error);
    return NextResponse.json(
      { success: false, error: "خطای سرور در دریافت کتابخانه کاربر." },
      { status: 500 }
    );
  }
}
