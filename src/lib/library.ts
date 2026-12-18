import { prisma, isTransientDbError, withDbRetry } from "@/lib/db";

export interface LibraryDataClient {
  purchase: { findMany: (args: any) => Promise<any[]> };
  printOrder: { findMany: (args: any) => Promise<any[]> };
  customPatternRequest: { findMany: (args: any) => Promise<any[]> };
}

export interface UserLibraryResult {
  ok: true;
  purchases: any[];
  printOrders: any[];
  customRequests: any[];
  partial?: boolean;
  warnings?: string[];
}

export interface UserLibraryFailure {
  ok: false;
  status: 500 | 503;
  error: string;
  retryable: boolean;
}

/**
 * Loads the authenticated user's digital purchases, print orders, and custom requests.
 * Retries transient connection/cold-start errors and isolates partial section failures
 * so one failing query does not block the user's remaining library data.
 */
export async function fetchUserLibrary(
  userId: string,
  client: LibraryDataClient = prisma,
  retryFn: typeof withDbRetry = withDbRetry
): Promise<UserLibraryResult | UserLibraryFailure> {
  const queries = [
    {
      key: "purchases" as const,
      run: () =>
        retryFn(() =>
          client.purchase.findMany({
            where: { userId },
            select: {
              id: true,
              patternId: true,
              pricePaid: true,
              deliveryFormat: true,
              transactionRef: true,
              status: true,
              createdAt: true,
              pattern: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  coverImage: true,
                  category: true,
                  baseBlock: true,
                  draftingMethod: true,
                  printEnabled: true,
                  printAddonPrice: true,
                  supportedSizes: true,
                  fileFormats: true,
                  creator: {
                    select: { id: true, name: true },
                  },
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        ),
    },
    {
      key: "printOrders" as const,
      run: () =>
        retryFn(() =>
          client.printOrder.findMany({
            where: { userId },
            include: {
              pattern: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  coverImage: true,
                  category: true,
                  baseBlock: true,
                  draftingMethod: true,
                  supportedSizes: true,
                  fileFormats: true,
                  printAddonPrice: true,
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        ),
    },
    {
      key: "customRequests" as const,
      run: () =>
        retryFn(() =>
          client.customPatternRequest.findMany({
            where: { requesterId: userId },
            select: {
              id: true,
              title: true,
              description: true,
              referenceImageUrl: true,
              budgetToman: true,
              preferredFormat: true,
              aiSummary: true,
              status: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
          })
        ),
    },
  ];

  const settled = await Promise.allSettled(queries.map((q) => q.run()));

  const data: Record<(typeof queries)[number]["key"], any[]> = {
    purchases: [],
    printOrders: [],
    customRequests: [],
  };
  const errors: unknown[] = [];
  const warnings: string[] = [];

  settled.forEach((result, index) => {
    const key = queries[index].key;
    if (result.status === "fulfilled") {
      data[key] = Array.isArray(result.value) ? result.value : [];
    } else {
      errors.push(result.reason);
      warnings.push(key);
    }
  });

  if (errors.length > 0) {
    console.error("fetchUserLibrary query error(s):", errors);
  }

  if (errors.length === queries.length) {
    const transient = errors.some((e) => isTransientDbError(e));
    return {
      ok: false,
      status: transient ? 503 : 500,
      error: transient
        ? "ارتباط با سرور پایگاه داده موقتاً برقرار نیست. لطفاً چند لحظه دیگر دوباره تلاش کنید."
        : "خطای سرور در دریافت کتابخانه کاربر.",
      retryable: true,
    };
  }

  return {
    ok: true,
    purchases: data.purchases,
    printOrders: data.printOrders,
    customRequests: data.customRequests,
    ...(warnings.length > 0 ? { partial: true, warnings } : {}),
  };
}
