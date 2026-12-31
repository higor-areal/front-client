/**
 * In-memory cache (10-minute TTL) for ticket details and rendered QR data URLs.
 * Never persisted to localStorage or sessionStorage; cleared on logout or 401.
 */

export const TICKET_CACHE_TTL_MS = 10 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class MemoryTtlCache<T> {
  private entries = new Map<string, CacheEntry<T>>();
  private inFlight = new Map<string, Promise<T>>();
  private readonly ttlMs: number;

  constructor(ttlMs = TICKET_CACHE_TTL_MS) {
    this.ttlMs = ttlMs;
  }

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, now = Date.now()): void {
    this.entries.set(key, { value, expiresAt: now + this.ttlMs });
  }

  delete(key: string): void {
    this.entries.delete(key);
    this.inFlight.delete(key);
  }

  clear(): void {
    this.entries.clear();
    this.inFlight.clear();
  }

  /**
   * Returns cached value if fresh, shares any in-flight request for the same key,
   * or invokes `loader` and caches the resolved value for `ttlMs`.
   */
  load(key: string, loader: () => Promise<T>, options?: { force?: boolean; now?: number }): Promise<T> {
    const now = options?.now ?? Date.now();
    if (!options?.force) {
      const hit = this.get(key, now);
      if (hit !== undefined) return Promise.resolve(hit);
      const pending = this.inFlight.get(key);
      if (pending) return pending;
    } else {
      this.entries.delete(key);
    }

    const promise = loader()
      .then((value) => {
        this.set(key, value, options?.now ?? Date.now());
        return value;
      })
      .finally(() => {
        if (this.inFlight.get(key) === promise) {
          this.inFlight.delete(key);
        }
      });

    this.inFlight.set(key, promise);
    return promise;
  }
}
