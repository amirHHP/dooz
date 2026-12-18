/**
 * Targeted Unit Tests: Library API Resilience & DB Pooler Normalization
 * Verifies Neon pooler URL normalization, transient DB retry logic,
 * partial-failure isolation, and 503/500 handling in fetchUserLibrary.
 */

import { describe, test } from '../runner.mjs';
import { assert, assertEqual } from '../harness/index.mjs';
import {
  normalizeDatabaseUrl,
  isTransientDbError,
  withDbRetry,
} from '../../src/lib/db.ts';
import { fetchUserLibrary } from '../../src/lib/library.ts';

describe('DB Connection Hardening & Transient Retry', () => {
  test('normalizeDatabaseUrl adds pgbouncer=true and connect_timeout=15 for Neon pooler URLs', () => {
    const raw =
      'postgresql://user:pass@ep-frosty-sea-bc5kt3zl-pooler.c-16.us-east-1.aws.neon.tech/neondb?sslmode=require';
    const normalized = normalizeDatabaseUrl(raw);
    const parsed = new URL(normalized);

    assertEqual(parsed.searchParams.get('sslmode'), 'require', 'Preserves sslmode');
    assertEqual(parsed.searchParams.get('pgbouncer'), 'true', 'Adds pgbouncer=true');
    assertEqual(parsed.searchParams.get('connect_timeout'), '15', 'Adds connect_timeout=15');
  });

  test('normalizeDatabaseUrl preserves existing pgbouncer/connect_timeout and leaves non-pooler URLs unchanged', () => {
    const alreadyConfigured =
      'postgresql://user:pass@ep-test-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&pgbouncer=false&connect_timeout=30';
    const parsed = new URL(normalizeDatabaseUrl(alreadyConfigured));
    assertEqual(parsed.searchParams.get('pgbouncer'), 'false', 'Does not overwrite pgbouncer');
    assertEqual(parsed.searchParams.get('connect_timeout'), '30', 'Does not overwrite connect_timeout');

    const local = 'postgresql://postgres:postgres@localhost:5432/dooz?schema=public';
    assertEqual(normalizeDatabaseUrl(local), local, 'Localhost URL unchanged');
    assertEqual(normalizeDatabaseUrl(undefined), undefined, 'Undefined returns undefined');
    assertEqual(normalizeDatabaseUrl(''), undefined, 'Empty returns undefined');
  });

  test('isTransientDbError classifies cold-start/pool errors as transient and business errors as non-transient', () => {
    assertEqual(isTransientDbError({ code: 'P1001', message: "Can't reach database server" }), true);
    assertEqual(isTransientDbError({ code: 'P1017', message: 'Server has closed the connection' }), true);
    assertEqual(isTransientDbError({ name: 'PrismaClientInitializationError', message: 'init failed' }), true);
    assertEqual(isTransientDbError({ meta: { code: '42P05' }, message: 'prepared statement "s0" already exists' }), true);

    assertEqual(isTransientDbError({ code: 'P2002', message: 'Unique constraint failed' }), false);
    assertEqual(isTransientDbError({ code: 'P2021', message: 'Table does not exist' }), false);
    assertEqual(isTransientDbError(new Error('Invalid input')), false);
  });

  test('withDbRetry retries transient failures and succeeds when DB recovers', async () => {
    let attempts = 0;
    const result = await withDbRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          const err = new Error("Can't reach database server");
          err.code = 'P1001';
          throw err;
        }
        return 'ok';
      },
      { retries: 2, baseDelayMs: 1 }
    );

    assertEqual(result, 'ok', 'Should resolve after transient retries');
    assertEqual(attempts, 3, 'Should have attempted 3 times');
  });

  test('withDbRetry fails fast without retrying non-transient errors', async () => {
    let attempts = 0;
    let caught = null;
    try {
      await withDbRetry(
        async () => {
          attempts += 1;
          const err = new Error('Unique constraint failed');
          err.code = 'P2002';
          throw err;
        },
        { retries: 2, baseDelayMs: 1 }
      );
    } catch (err) {
      caught = err;
    }

    assert(caught !== null, 'Should rethrow non-transient error');
    assertEqual(attempts, 1, 'Should not retry non-transient error');
  });
});

describe('Library Data Loader Resilience (fetchUserLibrary)', () => {
  test('returns purchases, printOrders, and customRequests when all succeed', async () => {
    const mockClient = {
      purchase: { findMany: async () => [{ id: 'pur-1', patternId: 'pat-1' }] },
      printOrder: { findMany: async () => [{ id: 'prt-1', patternId: 'pat-1' }] },
      customPatternRequest: { findMany: async () => [{ id: 'req-1', title: 'مانتو' }] },
    };

    const res = await fetchUserLibrary('user-1', mockClient, (op) => op());
    assertEqual(res.ok, true);
    assertEqual(res.purchases.length, 1);
    assertEqual(res.printOrders.length, 1);
    assertEqual(res.customRequests.length, 1);
    assertEqual(res.partial, undefined);
  });

  test('recovers transparently on transient cold-start error via retry', async () => {
    let purchaseCalls = 0;
    const mockClient = {
      purchase: {
        findMany: async () => {
          purchaseCalls += 1;
          if (purchaseCalls === 1) {
            const err = new Error('Server has closed the connection');
            err.code = 'P1017';
            throw err;
          }
          return [{ id: 'pur-recovered' }];
        },
      },
      printOrder: { findMany: async () => [] },
      customPatternRequest: { findMany: async () => [] },
    };

    const res = await fetchUserLibrary(
      'user-1',
      mockClient,
      (op) => withDbRetry(op, { retries: 2, baseDelayMs: 1 })
    );
    assertEqual(res.ok, true);
    assertEqual(purchaseCalls, 2);
    assertEqual(res.purchases[0].id, 'pur-recovered');
  });

  test('isolates partial query failure so purchases still load instead of failing with 500', async () => {
    const mockClient = {
      purchase: { findMany: async () => [{ id: 'pur-1' }] },
      printOrder: {
        findMany: async () => {
          const err = new Error('The table `public.PrintOrder` does not exist');
          err.code = 'P2021';
          throw err;
        },
      },
      customPatternRequest: { findMany: async () => [] },
    };

    const res = await fetchUserLibrary(
      'user-1',
      mockClient,
      (op) => withDbRetry(op, { retries: 1, baseDelayMs: 1 })
    );
    assertEqual(res.ok, true);
    assertEqual(res.purchases.length, 1);
    assertEqual(res.printOrders.length, 0);
    assertEqual(res.partial, true);
    assertEqual(res.warnings[0], 'printOrders');
  });

  test('returns 503 retryable failure when all queries fail due to unreachable DB', async () => {
    const dbDown = () => {
      const err = new Error("Can't reach database server");
      err.code = 'P1001';
      return Promise.reject(err);
    };

    const mockClient = {
      purchase: { findMany: dbDown },
      printOrder: { findMany: dbDown },
      customPatternRequest: { findMany: dbDown },
    };

    const res = await fetchUserLibrary(
      'user-1',
      mockClient,
      (op) => withDbRetry(op, { retries: 1, baseDelayMs: 1 })
    );
    assertEqual(res.ok, false);
    assertEqual(res.status, 503);
    assertEqual(res.retryable, true);
  });

  test('returns 500 when all queries fail with non-transient errors', async () => {
    const badQuery = () => Promise.reject(new Error('Unexpected query failure'));

    const mockClient = {
      purchase: { findMany: badQuery },
      printOrder: { findMany: badQuery },
      customPatternRequest: { findMany: badQuery },
    };

    const res = await fetchUserLibrary(
      'user-1',
      mockClient,
      (op) => withDbRetry(op, { retries: 1, baseDelayMs: 1 })
    );
    assertEqual(res.ok, false);
    assertEqual(res.status, 500);
    assertEqual(res.retryable, true);
  });
});
