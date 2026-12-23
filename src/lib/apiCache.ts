// Lightweight client-side GET request deduplication, TTL cache, and 429 rate-limit backoff.
// Prevents duplicate bursts (e.g. StrictMode double-mounts, rapid navigation, multiple components
// reading /api/settings or /api/products) from tripping proxy rate limits.

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let rateLimitedUntil = 0;

export function isRateLimited(): boolean {
  return Date.now() < rateLimitedUntil;
}

export function getRateLimitRemainingMs(): number {
  return Math.max(0, rateLimitedUntil - Date.now());
}

export function markRateLimited(cooldownMs = 60_000): void {
  rateLimitedUntil = Math.max(rateLimitedUntil, Date.now() + cooldownMs);
}

export function clearRateLimitCooldown(): void {
  rateLimitedUntil = 0;
}

export function invalidateApiCache(urlPrefix?: string): void {
  if (!urlPrefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(urlPrefix)) {
      responseCache.delete(key);
    }
  }
}

/**
 * Fetches JSON from a GET endpoint with:
 * - In-flight request coalescing (identical concurrent requests share 1 network call)
 * - Short TTL caching (default 60s)
 * - Automatic global backoff on HTTP 429 responses
 */
export async function cachedFetchJson<T = any>(
  url: string,
  options?: {
    ttlMs?: number;
    headers?: Record<string, string>;
    forceRefresh?: boolean;
  }
): Promise<T | null> {
  const ttlMs = options?.ttlMs ?? 60_000;
  const authKey = options?.headers?.Authorization ? "::auth" : "";
  const cacheKey = `${url}${authKey}`;

  if (!options?.forceRefresh) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  }

  // Respect active 429 cooldown for non-forced requests (return stale cache if available)
  if (!options?.forceRefresh && isRateLimited()) {
    const stale = responseCache.get(cacheKey);
    return stale ? (stale.data as T) : null;
  }

  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return (await existing) as T | null;
  }

  const requestPromise = (async () => {
    try {
      const res = await fetch(url, {
        method: "GET",
        headers: options?.headers,
      });

      if (res.status === 429) {
        markRateLimited(60_000);
        const stale = responseCache.get(cacheKey);
        return stale ? stale.data : null;
      }

      if (!res.ok) {
        return null;
      }

      const data = await res.json();
      if (ttlMs > 0) {
        responseCache.set(cacheKey, {
          data,
          expiresAt: Date.now() + ttlMs,
        });
      }
      return data;
    } catch {
      const stale = responseCache.get(cacheKey);
      return stale ? stale.data : null;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  return (await requestPromise) as T | null;
}

/**
 * Shared Socket.IO client options so a dropped proxy WebSocket never spams infinite polling retries.
 */
export const SAFE_SOCKET_OPTIONS = {
  reconnectionAttempts: 3,
  reconnectionDelay: 5000,
  reconnectionDelayMax: 15000,
  timeout: 10000,
};
