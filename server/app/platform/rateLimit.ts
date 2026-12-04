/** Fixed-window counter kept in memory, which is enough for avvado's single API process. */
export class RateLimiter {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number
  ) {}

  /** Counts one attempt and reports whether it is still within the limit. */
  allow(key: string, now = Date.now()): boolean {
    for (const [stored, bucket] of this.buckets) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(stored);
      }
    }
    const bucket = this.buckets.get(key) ?? { count: 0, resetAt: now + this.windowMs };
    bucket.count += 1;
    this.buckets.set(key, bucket);
    return bucket.count <= this.limit;
  }
}
