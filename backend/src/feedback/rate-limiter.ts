import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 5;
const CLEANUP_THRESHOLD = 1_000;

@Injectable()
export class FeedbackRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly windowMs = DEFAULT_WINDOW_MS;
  private readonly maxRequests = DEFAULT_MAX_REQUESTS;

  check(key: string): void {
    const now = Date.now();
    const cutoff = now - this.windowMs;

    if (this.hits.size > CLEANUP_THRESHOLD) {
      this.cleanup(cutoff);
    }

    const timestamps = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (timestamps.length >= this.maxRequests) {
      this.hits.set(key, timestamps);
      throw new HttpException(
        'Too many feedback submissions. Please try again in a minute.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    timestamps.push(now);
    this.hits.set(key, timestamps);
  }

  private cleanup(cutoff: number): void {
    for (const [key, timestamps] of this.hits.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, active);
      }
    }
  }
}
