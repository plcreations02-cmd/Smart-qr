import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 10;
const CLEANUP_THRESHOLD = 1_000;

@Injectable()
export class RegistrationRateLimiter {
  private readonly hits = new Map<string, number[]>();

  check(key: string): void {
    const now = Date.now();
    const cutoff = now - WINDOW_MS;

    if (this.hits.size > CLEANUP_THRESHOLD) {
      for (const [entryKey, timestamps] of this.hits.entries()) {
        const active = timestamps.filter((ts) => ts > cutoff);
        if (active.length === 0) {
          this.hits.delete(entryKey);
        } else {
          this.hits.set(entryKey, active);
        }
      }
    }

    const timestamps = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (timestamps.length >= MAX_REQUESTS) {
      this.hits.set(key, timestamps);
      throw new HttpException(
        'Too many requests. Please wait a minute and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    timestamps.push(now);
    this.hits.set(key, timestamps);
  }
}
